import type { FC } from 'react'
import { useContext } from 'react'
import { useRouter } from 'next/router'

import {
  hasAllAppealJudges,
  isCompletedCase,
  isDefenceUser,
  isPrisonAdminUser,
  isPublicProsecutionOfficeUser,
} from '@island.is/judicial-system/types'
import { FormContext } from '@island.is/judicial-system-web/src/components/FormProvider/FormProvider'
import { UserContext } from '@island.is/judicial-system-web/src/components/UserProvider/UserProvider'
import type { AppealCase } from '@island.is/judicial-system-web/src/graphql/schema'
import { isNonEmptyArray } from '@island.is/judicial-system-web/src/utils/arrayHelpers'

import InfoCard from './InfoCard'
import {
  resolveClosedIndictmentAppealCase,
  shouldShowAppealProsecutor,
  shouldShowVerdictAppealOutcome,
} from './InfoCardClosedIndictment.logic'
import useInfoCardItems from './useInfoCardItems'

export interface Props {
  displayAppealExpirationInfo?: boolean
  displayVerdictViewDate?: boolean
  displaySentToPrisonAdminDate?: boolean
  // The appeal the Court of Appeals section describes. Left undefined, the
  // card takes the appeal named in the query string, or when none is named the
  // case level appeal, then a completed verdict appeal; null means there is no
  // appeal to describe.
  appealCase?: AppealCase | null
}

const InfoCardClosedIndictment: FC<Props> = (props) => {
  const { workingCase } = useContext(FormContext)
  const { user } = useContext(UserContext)
  const router = useRouter()
  const queryValue = router.query?.appealCaseId
  const appealCaseId = typeof queryValue === 'string' ? queryValue : undefined
  // The appeal this page is about - the same one the items below read, so the
  // section appears exactly when that appeal has a case number.
  const targetAppealCase = resolveClosedIndictmentAppealCase(
    workingCase,
    props.appealCase,
    appealCaseId,
    user,
  )

  const {
    defendants,
    cancelledAndDismissedDefendants,
    policeCaseNumbers,
    courtCaseNumber,
    prosecutorsOffice,
    mergeCase,
    court,
    prosecutor,
    judge,
    offenses,
    indictmentReviewer,
    indictmentReviewDecision,
    indictmentReviewedDate,
    indictmentCreated,
    civilClaimants,
    registrar,
    appealCaseNumber,
    appealAssistant,
    appealJudges,
    appealProsecutor,
    appealRulingDecision,
    appealRulingDate,
    linkedCaseSections,
  } = useInfoCardItems('h4', targetAppealCase ?? null)

  const {
    displayAppealExpirationInfo,
    displayVerdictViewDate,
    displaySentToPrisonAdminDate,
  } = props

  const excludedDefendants =
    isDefenceUser(user) && isCompletedCase(workingCase.state)
      ? []
      : workingCase.defendants?.filter(
          (defendant) => defendant.indictmentCancelledOrDismissedState !== null,
        )

  return (
    <InfoCard
      sections={[
        {
          id: 'defendants-section',
          items: [
            defendants({
              caseType: workingCase.type,
              displayAppealExpirationInfo,
              displayVerdictViewDate,
              displaySentToPrisonAdminDate,
            }),
          ],
        },
        ...(workingCase.hasCivilClaims
          ? [{ id: 'civil-claimant-section', items: [civilClaimants] }]
          : []),
        {
          id: 'case-info-section',
          items: [
            indictmentCreated,
            policeCaseNumbers,
            courtCaseNumber,
            prosecutorsOffice,
            mergeCase,
            court,
            prosecutor(workingCase.type),
            judge,
            ...(workingCase.registrar ? [registrar] : []),
            offenses,
          ],
          columns: 2,
        },
        // The cases this one was merged with or split from. They belong here
        // just as much as on the active card - a case does not stop having
        // been merged when it closes.
        ...linkedCaseSections,
        ...(targetAppealCase?.appealCaseNumber
          ? [
              {
                id: 'court-of-appeal-section',
                items: [
                  appealCaseNumber,
                  ...(appealAssistant ? [appealAssistant] : []),
                  ...(hasAllAppealJudges(targetAppealCase)
                    ? [appealJudges]
                    : []),
                  ...(shouldShowAppealProsecutor(workingCase, targetAppealCase)
                    ? [appealProsecutor]
                    : []),
                  ...(shouldShowVerdictAppealOutcome(targetAppealCase, user)
                    ? [
                        appealRulingDecision,
                        ...(targetAppealCase?.appealRulingDate
                          ? [appealRulingDate]
                          : []),
                      ]
                    : []),
                ],
                columns: 2,
              },
            ]
          : []),
        ...(workingCase.indictmentReviewer?.name &&
        (isPublicProsecutionOfficeUser(user) || isPrisonAdminUser(user))
          ? [
              {
                id: 'additional-data-section',
                items: [
                  indictmentReviewer,
                  ...(workingCase.defendants?.some(
                    (d) => d.indictmentReviewDecision,
                  )
                    ? [indictmentReviewDecision]
                    : []),
                  ...(workingCase.indictmentReviewedDate
                    ? [
                        indictmentReviewedDate(
                          workingCase.indictmentReviewedDate,
                        ),
                      ]
                    : []),
                ],
                columns: 2,
              },
            ]
          : []),
        ...(isNonEmptyArray(excludedDefendants)
          ? [
              {
                id: 'cancelled-and-dismissed-defendants-section',
                items:
                  excludedDefendants.map((defendant) =>
                    cancelledAndDismissedDefendants(defendant),
                  ) || [],
                columns: 2,
              },
            ]
          : []),
      ]}
    />
  )
}

export default InfoCardClosedIndictment
