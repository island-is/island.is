import type { FC } from 'react'
import { useContext } from 'react'
import { useIntl } from 'react-intl'
import { AnimatePresence, motion } from 'motion/react'

import { Box, Icon, LinkV2, Tag, Text } from '@island.is/island-ui/core'
import { DISTRICT_COURT_INDICTMENT_CASE_COURT_OVERVIEW_ROUTE } from '@island.is/judicial-system/consts'
import {
  districtCourtAbbreviation,
  formatDate,
  formatDOB,
} from '@island.is/judicial-system/formatters'
import { isPublicProsecutionOfficeUser } from '@island.is/judicial-system/types'
import { core } from '@island.is/judicial-system-web/messages'
import { isAcquittedByPublicProsecutionOffice } from '@island.is/judicial-system-web/src/components/Cards/VerdictTimelineCard/VerdictTimelineCard.logic'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components/FormProvider/FormProvider'
import RenderPersonalData from '@island.is/judicial-system-web/src/components/InfoCard/RenderPersonalInfo/RenderPersonalInfo'
import { strings as infoCardStrings } from '@island.is/judicial-system-web/src/components/InfoCard/useInfoCardItems.strings'
import { link } from '@island.is/judicial-system-web/src/components/MarkdownWrapper/MarkdownWrapper.css'
import { UserContext } from '@island.is/judicial-system-web/src/components/UserProvider/UserProvider'
import type { Defendant } from '@island.is/judicial-system-web/src/graphql/schema'
import {
  CaseIndictmentRulingDecision,
  ServiceRequirement,
  SessionArrangements,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { isNonEmptyArray } from '@island.is/judicial-system-web/src/utils/arrayHelpers'
import { stack } from '@island.is/judicial-system-web/src/utils/styles/recipes.css'

import {
  getAppealExpirationInfo,
  getDefendantTagConfig,
  getInfoCardDefender,
  getVerdictViewDateText,
} from './DefendantInfo.logic'
import { strings } from './DefendantInfo.strings'
import * as styles from './DefendantInfo.css'

interface Defender {
  name?: string | null
  defenderNationalId?: string | null
  sessionArrangement?: SessionArrangements | null
  email?: string | null
  phoneNumber?: string | null
}

interface DefendantInfoProps {
  defendant: Defendant
  courtId?: string
  displayAppealExpirationInfo?: boolean
  displayVerdictViewDate?: boolean
  displaySentToPrisonAdminDate?: boolean
  defender?: Defender
  displayOpenCaseReference?: boolean
  indictmentRulingDecision?: CaseIndictmentRulingDecision | null
  verdictAppealCase?: WorkingCase['verdictAppealCase']
}

const ConnectedCasesInfo = ({
  defendant,
  courtId,
}: {
  defendant: Defendant
  courtId?: string
}) => {
  const connectedCases = defendant.connectedCases

  return (
    isNonEmptyArray(connectedCases) && (
      <Box display="flex" flexWrap="wrap">
        <Box
          display="inlineFlex"
          columnGap={1}
          alignItems="center"
          className={styles.connectedCasesContainer}
        >
          <Icon icon="warning" size="medium" color="blue400" type="outline" />
          <Text fontWeight="semiBold">{'Opin mál gegn ákærða: '}</Text>
        </Box>
        {connectedCases.map((connectedCase, i) => {
          const hasCourtAccess = courtId === connectedCase.court?.id
          const key = `${defendant.id}-${connectedCase.id}`

          return (
            <Box component="span" key={key}>
              {hasCourtAccess ? (
                <LinkV2
                  href={`${DISTRICT_COURT_INDICTMENT_CASE_COURT_OVERVIEW_ROUTE}/${connectedCase.id}`}
                  className={link}
                >
                  <Text as="span" whiteSpace="pre">
                    {connectedCase.courtCaseNumber}
                  </Text>
                </LinkV2>
              ) : (
                <Text as="span" whiteSpace="pre">
                  {`${
                    connectedCase.courtCaseNumber
                  } (${districtCourtAbbreviation(connectedCase.court?.name)})`}
                </Text>
              )}
              {i < connectedCases.length - 1 && (
                <Text as="span" whiteSpace="pre">{`, `}</Text>
              )}
            </Box>
          )
        })}
      </Box>
    )
  )
}

export const DefendantInfo: FC<DefendantInfoProps> = (props) => {
  const {
    defendant,
    courtId,
    displayAppealExpirationInfo,
    displayVerdictViewDate,
    displaySentToPrisonAdminDate = true,
    displayOpenCaseReference,
    defender,
    indictmentRulingDecision,
    verdictAppealCase,
  } = props
  const { formatMessage } = useIntl()
  const { user } = useContext(UserContext)
  const displayedDefender = getInfoCardDefender(defendant, {
    user,
    fallback: {
      name: defender?.name,
      email: defender?.email,
      phoneNumber: defender?.phoneNumber,
    },
  })
  const hasDefender = Boolean(
    displayedDefender.name ||
      displayedDefender.email ||
      displayedDefender.phoneNumber,
  )
  const defenderLabel =
    defender?.sessionArrangement ===
    SessionArrangements.ALL_PRESENT_SPOKESPERSON
      ? strings.spokesperson
      : strings.defender
  const {
    name: defenderName,
    email: defenderEmail,
    phoneNumber: defenderPhoneNumber,
  } = displayedDefender

  const appealExpirationInfo = getAppealExpirationInfo({
    verdictAppealDeadline: defendant.verdictAppealDeadline,
    isVerdictAppealDeadlineExpired: defendant.isVerdictAppealDeadlineExpired,
    serviceRequirement: defendant.verdict?.serviceRequirement,
  })

  const defendantTagConfig = getDefendantTagConfig({
    verdict: defendant.verdict,
    isAcquittedByPublicProsecutionOffice: isAcquittedByPublicProsecutionOffice(
      { verdictAppealCase },
      defendant,
    ),
    isPublicProsecutionOffice: isPublicProsecutionOfficeUser(user),
    indictmentRulingDecision,
    isClosedWithoutEnforcement: defendant.isClosedWithoutEnforcement,
  })

  return (
    <Box display="flex" justifyContent="spaceBetween">
      <div className={stack({ gap: 1 })}>
        <Text>
          <Text
            as="span"
            fontWeight="semiBold"
          >{`${infoCardStrings.name}: `}</Text>
          <Text as="span">
            {defendant.name}
            {defendant.nationalId &&
              `, ${formatDOB(defendant.nationalId, defendant.noNationalId)}`}
            {defendant.citizenship && `, (${defendant.citizenship})`}
          </Text>
        </Text>
        <Text>
          <Text
            as="span"
            fontWeight="semiBold"
          >{`${core.addressOrResidence}: `}</Text>
          <Text as="span">
            {defendant.address ? defendant.address : 'Ekki skráð'}
          </Text>
        </Text>
        <Text>
          <Text as="span" whiteSpace="pre" fontWeight="semiBold">
            {`${defenderLabel}: `}
          </Text>
          {hasDefender ? (
            RenderPersonalData({
              name: defenderName,
              email: defenderEmail,
              phoneNumber: defenderPhoneNumber,
              breakSpaces: false,
            })
          ) : (
            <Text as="span">{strings.noDefender}</Text>
          )}
        </Text>
        {displayAppealExpirationInfo && (
          <Text fontWeight="semiBold">
            {formatMessage(appealExpirationInfo.message, {
              appealExpirationDate: appealExpirationInfo.date,
              deadlineType: defendant.verdict?.isDefaultJudgement
                ? 'Endurupptökufrestur'
                : 'Áfrýjunarfrestur',
            })}
          </Text>
        )}
        {displayVerdictViewDate &&
          defendant.verdict?.serviceRequirement &&
          defendant.verdict?.serviceRequirement !==
            ServiceRequirement.NOT_REQUIRED && (
            <Text fontWeight="semiBold">
              {getVerdictViewDateText(
                formatMessage,
                defendant.verdict?.serviceDate,
              )}
            </Text>
          )}
        {displaySentToPrisonAdminDate && defendant.sentToPrisonAdminDate && (
          <Text fontWeight="semiBold">
            {formatMessage(
              {
                id: strings.sendToPrisonAdminDate,
                defaultMessage: strings.sendToPrisonAdminDate,
              },
              {
                date: formatDate(defendant.sentToPrisonAdminDate, 'PPP'),
              },
            )}
          </Text>
        )}
        {isPublicProsecutionOfficeUser(user) &&
          defendant.isClosedWithoutEnforcement &&
          defendant.closedWithoutEnforcementDate && (
            <Text fontWeight="semiBold">
              {`Máli lokið án fullnustu ${formatDate(
                defendant.closedWithoutEnforcementDate,
                'PPP',
              )}`}
            </Text>
          )}
        {defendant.indictmentCancelledOrDismissedState && (
          <Text fontWeight="semiBold">{`${
            defendant.indictmentCancelledOrDismissedState.type ===
            CaseIndictmentRulingDecision.DISMISSAL
              ? 'Vísað frá'
              : 'Niðurfellt'
          } ${formatDate(
            defendant.indictmentCancelledOrDismissedState.time,
            'dd.MM.y',
          )}`}</Text>
        )}
        {displayOpenCaseReference && (
          <ConnectedCasesInfo defendant={defendant} courtId={courtId} />
        )}
      </div>
      {defendantTagConfig && defendant.verdict ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            key={defendantTagConfig.key}
          >
            <Tag variant={defendantTagConfig.variant} outlined disabled>
              {defendantTagConfig.label}
            </Tag>
          </motion.span>
        </AnimatePresence>
      ) : defendantTagConfig ? (
        <Tag variant={defendantTagConfig.variant} outlined disabled>
          {defendantTagConfig.label}
        </Tag>
      ) : null}
    </Box>
  )
}
