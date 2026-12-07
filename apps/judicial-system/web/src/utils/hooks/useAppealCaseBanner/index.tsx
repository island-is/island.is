import type { ReactElement } from 'react'
import { useContext } from 'react'
import router from 'next/router'

import { Box, Button, Text, Tooltip } from '@island.is/island-ui/core'
import {
  DEFENDER_APPEAL_CASE_APPEAL_ROUTE,
  DEFENDER_APPEAL_CASE_STATEMENT_ROUTE,
  PROSECUTION_APPEAL_CASE_APPEAL_ROUTE,
  PROSECUTION_APPEAL_CASE_STATEMENT_ROUTE,
} from '@island.is/judicial-system/consts'
import { formatDate } from '@island.is/judicial-system/formatters'
import {
  isDefenceUser,
  isDistrictCourtUser,
  isProsecutionUser,
} from '@island.is/judicial-system/types'
import { appealRuling } from '@island.is/judicial-system-web/messages'
import {
  AlertBanner,
  FormContext,
  UserContext,
} from '@island.is/judicial-system-web/src/components'
import {
  AppealCaseRulingDecision,
  AppealCaseState,
  AppealCaseTransition,
  InstitutionType,
} from '@island.is/judicial-system-web/src/graphql/schema'
import useAppealCase from '@island.is/judicial-system-web/src/utils/hooks/useAppealCase'
import useAppealCaseModals from '@island.is/judicial-system-web/src/utils/hooks/useAppealCaseModals'
import useTargetAppealCaseByAppealCaseId from '@island.is/judicial-system-web/src/utils/hooks/useTargetAppealCaseByAppealCaseId'
import {
  getAppealActorText,
  getCurrentUserStatementDate,
} from '@island.is/judicial-system-web/src/utils/utils'

import * as styles from './useAppealCaseBanner.css'

const renderLinkButton = (text: string, href: string) => (
  <Button
    variant="text"
    size="small"
    onClick={() => {
      router.push(href)
    }}
  >
    {text}
  </Button>
)

export const getAppealDecision = (
  appealRulingDecision?: AppealCaseRulingDecision | null,
) => {
  switch (appealRulingDecision) {
    case AppealCaseRulingDecision.ACCEPTING:
      return appealRuling.decisionAccept
    case AppealCaseRulingDecision.REPEAL:
      return appealRuling.decisionRepeal
    case AppealCaseRulingDecision.CHANGED:
    case AppealCaseRulingDecision.CHANGED_SIGNIFICANTLY:
      return appealRuling.decisionChanged
    case AppealCaseRulingDecision.DISMISSED_FROM_COURT_OF_APPEAL:
      return appealRuling.decisionDismissedFromCourtOfAppeal
    case AppealCaseRulingDecision.DISMISSED_FROM_COURT:
      return appealRuling.decisionDismissedFromCourt
    case AppealCaseRulingDecision.REMAND:
      return appealRuling.decisionRemand
    case AppealCaseRulingDecision.DISCONTINUED:
      return appealRuling.decisionDiscontinued
    default:
      return undefined
  }
}

// hideActions leaves the appeal's status in the banner, status texts included,
// and drops what the user could do about it, for a user who has access to the
// case without being a party to the appeal.
const useAppealCaseBanner = ({
  hideActions = false,
}: { hideActions?: boolean } = {}) => {
  const { user } = useContext(UserContext)
  const { workingCase, isLoadingWorkingCase, setWorkingCase, refreshCase } =
    useContext(FormContext)
  const { transitionAppealCase, isTransitioningAppealCase } = useAppealCase()
  // Resolves to the case-level appeal by default, or to the ruling-order
  // appeal selected by `?appealCaseId=…` on COA detail pages.
  const appealCase = useTargetAppealCaseByAppealCaseId()

  const appealRoute = isDefenceUser(user)
    ? DEFENDER_APPEAL_CASE_APPEAL_ROUTE
    : PROSECUTION_APPEAL_CASE_APPEAL_ROUTE
  const statementRoute = isDefenceUser(user)
    ? DEFENDER_APPEAL_CASE_STATEMENT_ROUTE
    : PROSECUTION_APPEAL_CASE_STATEMENT_ROUTE

  const {
    appealCaseModals,
    openConfirmAppealAfterDeadline,
    openConfirmStatementAfterDeadline,
    openAppealReceived,
  } = useAppealCaseModals({
    confirmAppealRoute: `${appealRoute}/${workingCase.id}`,
    confirmStatementRoute: `${statementRoute}/${workingCase.id}`,
  })

  const handleReceivedTransition = async () => {
    const success = await transitionAppealCase(
      workingCase.id,
      appealCase?.id ?? '',
      AppealCaseTransition.RECEIVE_APPEAL,
      setWorkingCase,
    )

    if (!success) {
      return
    }

    openAppealReceived()
    refreshCase()
  }

  let title = ''
  let description: string | undefined = undefined
  let child: ReactElement | null = null
  // Whether child is something the user can do, rather than a status text
  let isChildAction = false

  const {
    hasBeenAppealed,
    canBeAppealed,
    appealDeadline,
    isAppealDeadlineExpired,
    sharedWithProsecutorsOffice,
  } = workingCase
  const {
    appealState,
    appealReceivedByCourtDate,
    appealRulingDate,
    appealRulingDecision,
    statementDeadline,
    isStatementDeadlineExpired,
  } = appealCase ?? {}

  const isSharedWithProsecutor =
    isProsecutionUser(user) &&
    user?.institution?.id === sharedWithProsecutorsOffice?.id

  const currentUserStatementDate = getCurrentUserStatementDate(
    workingCase,
    appealCase,
    user,
  )

  const hasCurrentUserSentStatement = Boolean(currentUserStatementDate)

  // WITHDRAWN APPEAL BANNER IS HANDLED HERE:
  if (appealState === AppealCaseState.WITHDRAWN) {
    title = 'Úrskurður kærður'
    description = 'Afturkallað'
  }

  // COURT OF APPEALS AND SHARED WITH PROSECUTOR BANNER INFO IS HANDLED HERE
  else if (
    user?.institution?.type === InstitutionType.COURT_OF_APPEALS ||
    isSharedWithProsecutor
  ) {
    if (appealState === AppealCaseState.COMPLETED) {
      title = `Niðurstaða Landsréttar ${formatDate(appealRulingDate, 'PPP')}`
      description = getAppealDecision(appealRulingDecision)
    } else {
      title = 'Úrskurður kærður'
      description = `Frestur til að skila greinargerð ${
        isStatementDeadlineExpired ? 'rann' : 'rennur'
      } út ${formatDate(statementDeadline, 'PPPp')}`
    }
  }

  // DEFENDER, PROSECUTOR AND DISTRICT COURT BANNER INFO IS HANDLED HERE:
  // When appeal has been received
  else if (appealState === AppealCaseState.RECEIVED) {
    title = 'Úrskurður kærður'
    description = `Frestur til að skila greinargerð ${
      isStatementDeadlineExpired ? 'rann' : 'rennur'
    } út ${formatDate(statementDeadline, 'PPPp')}`
    if (hasCurrentUserSentStatement) {
      child = (
        <Text variant="small" color="mint800" fontWeight="semiBold">
          {`Greinargerð send ${formatDate(currentUserStatementDate, 'PPPp')}`}
        </Text>
      )
    } else if (isDistrictCourtUser(user)) {
      child = (
        <Text variant="small" color="mint800" fontWeight="semiBold">
          {`Tilkynning um móttöku send ${formatDate(
            appealReceivedByCourtDate,
            'PPPp',
          )}`}
        </Text>
      )
    } else {
      isChildAction = true
      child = isStatementDeadlineExpired ? (
        <Button
          variant="text"
          size="small"
          onClick={openConfirmStatementAfterDeadline}
        >
          Senda greinargerð
        </Button>
      ) : (
        renderLinkButton(
          'Senda greinargerð',
          isDefenceUser(user)
            ? `${DEFENDER_APPEAL_CASE_STATEMENT_ROUTE}/${workingCase.id}`
            : `${PROSECUTION_APPEAL_CASE_STATEMENT_ROUTE}/${workingCase.id}`,
        )
      )
    }
  } else if (appealState === AppealCaseState.COMPLETED) {
    title = `Niðurstaða Landsréttar ${formatDate(appealRulingDate, 'PPP')}`
    description = getAppealDecision(appealRulingDecision)
  }
  // When case has been appealed by prosecutor or defender
  else if (hasBeenAppealed) {
    title = 'Úrskurður kærður'
    description = getAppealActorText(workingCase)
    if (isProsecutionUser(user) || isDefenceUser(user)) {
      isChildAction = !hasCurrentUserSentStatement
      child = hasCurrentUserSentStatement ? (
        <Text variant="small" color="mint800" fontWeight="semiBold">
          {`Greinargerð send ${formatDate(currentUserStatementDate, 'PPPp')}`}
        </Text>
      ) : (
        renderLinkButton(
          'Senda greinargerð',
          `${
            isDefenceUser(user)
              ? DEFENDER_APPEAL_CASE_STATEMENT_ROUTE
              : PROSECUTION_APPEAL_CASE_STATEMENT_ROUTE
          }/${workingCase.id}`,
        )
      )
    } else if (isDistrictCourtUser(user)) {
      isChildAction = true
      child = (
        <Box>
          <Button
            variant="text"
            size="small"
            onClick={handleReceivedTransition}
            loading={isTransitioningAppealCase}
          >
            {'Senda tilkynningu um kæru til Landsréttar'}
          </Button>
          <span className={styles.tooltipContainer}>
            <Tooltip text="Tilkynning um móttöku kæru og frest til að skila greinargerð sendist á Landsrétt og aðila málsins" />
          </span>
        </Box>
      )
    }
  }
  // When case can be appealed
  else if (canBeAppealed) {
    title = `Kærufrestur ${
      isAppealDeadlineExpired ? 'rann' : 'rennur'
    } út ${formatDate(appealDeadline, 'PPPp')}`
    isChildAction = true
    child = isAppealDeadlineExpired ? (
      <Button
        variant="text"
        size="small"
        onClick={openConfirmAppealAfterDeadline}
      >
        Senda inn kæru
      </Button>
    ) : (
      renderLinkButton(
        'Senda inn kæru',
        `${
          isDefenceUser(user)
            ? DEFENDER_APPEAL_CASE_APPEAL_ROUTE
            : PROSECUTION_APPEAL_CASE_APPEAL_ROUTE
        }/${workingCase.id}`,
      )
    )
  }

  const appealBanner =
    isLoadingWorkingCase || (!title && !description) ? null : (
      <AlertBanner variant="warning" title={title} description={description}>
        {hideActions && isChildAction ? null : child}
      </AlertBanner>
    )

  return {
    appealBanner,
    appealModals: appealCaseModals,
  }
}

export default useAppealCaseBanner
