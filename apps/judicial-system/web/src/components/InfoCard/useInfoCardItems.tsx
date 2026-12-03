import { useContext } from 'react'
import { useIntl } from 'react-intl'
import cn from 'classnames'

import { Text } from '@island.is/island-ui/core'
import {
  ROUTE_HANDLER_ROUTE,
  TIME_FORMAT,
} from '@island.is/judicial-system/consts'
import {
  capitalize,
  formatCaseType,
  formatDate,
  getHumanReadableCaseIndictmentRulingDecision,
  readableIndictmentSubtypes,
} from '@island.is/judicial-system/formatters'
import {
  getAppealJudges,
  isCompletedCase,
  isDefenceUser,
  isIndictmentCase,
  isRequestCase,
} from '@island.is/judicial-system/types'
import { core, requestCourtDate } from '@island.is/judicial-system-web/messages'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import { FormContext } from '@island.is/judicial-system-web/src/components/FormProvider/FormProvider'
import { LinkComponent } from '@island.is/judicial-system-web/src/components/MarkdownWrapper/MarkdownWrapper'
import { UserContext } from '@island.is/judicial-system-web/src/components/UserProvider/UserProvider'
import type {
  AppealCase,
  CaseType,
  Defendant,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  CaseIndictmentRulingDecision,
  IndictmentCaseReviewDecision,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { getVerdictAppealRulingDecisionLabel } from '@island.is/judicial-system-web/src/routes/CourtOfAppeal/VerdictAppealSummary/VerdictAppealSummary.logic'
import { isNonEmptyArray } from '@island.is/judicial-system-web/src/utils/arrayHelpers'
import useTargetAppealCaseByAppealCaseId from '@island.is/judicial-system-web/src/utils/hooks/useTargetAppealCaseByAppealCaseId'
import { sortByIcelandicAlphabet } from '@island.is/judicial-system-web/src/utils/sortHelper'
import { stack } from '@island.is/judicial-system-web/src/utils/styles/recipes.css'
import {
  canDefenceUserOpenLinkedCase,
  getDefaultDefendantGender,
} from '@island.is/judicial-system-web/src/utils/utils'

import { CivilClaimantInfo } from './CivilClaimantInfo/CivilClaimantInfo'
import { DefendantInfo } from './DefendantInfo/DefendantInfo'
import RenderPersonalData from './RenderPersonalInfo/RenderPersonalInfo'
import { VictimInfo } from './VictimInfo/VictimInfo'
import type { Item } from './InfoCard'
import { strings } from './useInfoCardItems.strings'
import * as styles from './InfoCard.css'

type HeadingLevel = 'h2' | 'h3' | 'h4' | 'h5'

// Semantic heading level for the item titles built here. The visual size stays
// h4 so only the level exposed to assistive technology changes.
//
// `appealCase` names the appeal the Court of Appeals items describe. Left
// undefined, the appeal is resolved from the query string; null means there is
// no appeal to describe.
const useInfoCardItems = (
  titleAs: HeadingLevel = 'h4',
  appealCase?: AppealCase | null,
) => {
  const { formatMessage } = useIntl()
  const { workingCase } = useContext(FormContext)
  const { limitedAccess, user } = useContext(UserContext)
  // Which appeal these details belong to. A case can carry a case level appeal
  // and an appeal of each ruling order at once, and the Court of Appeals opens
  // one page per appeal, naming it in the query string. Falls back to the case
  // level appeal, which is what every page without that query string wants.
  // A page that knows its appeal passes it instead.
  const appealCaseFromQuery = useTargetAppealCaseByAppealCaseId()
  const targetAppealCase =
    appealCase === undefined ? appealCaseFromQuery : appealCase

  const defendants = ({
    caseType,
    displayAppealExpirationInfo,
    displayVerdictViewDate,
    displaySentToPrisonAdminDate,
    displayOpenCaseReference,
  }: {
    caseType?: CaseType | null
    displayAppealExpirationInfo?: boolean
    displayVerdictViewDate?: boolean
    displaySentToPrisonAdminDate?: boolean
    displayOpenCaseReference?: boolean
  }): Item => {
    const defendants = workingCase.defendants?.filter((defendant) =>
      isDefenceUser(user) && isCompletedCase(workingCase.state)
        ? true
        : !defendant.indictmentCancelledOrDismissedState,
    )
    const isMultipleDefendants = defendants && defendants.length > 1

    return {
      id: 'defendant-item',
      title: (
        <Text variant="h4" as={titleAs} marginBottom={2}>
          {capitalize(
            isRequestCase(caseType)
              ? formatMessage(
                  { id: core.defendant, defaultMessage: core.defendant },
                  {
                    suffix: isMultipleDefendants ? 'ar' : 'i',
                  },
                )
              : isMultipleDefendants
              ? core.indictmentDefendants
              : formatMessage(
                  {
                    id: core.indictmentDefendant,
                    defaultMessage: core.indictmentDefendant,
                  },
                  {
                    gender: getDefaultDefendantGender(defendants),
                  },
                ),
          )}
        </Text>
      ),
      values: defendants
        ? [
            <div key="defendants-grid" className={stack({ gap: 3 })}>
              {defendants.map((defendant, index) => (
                <div
                  key={`defendants-grid-${defendant.id}`}
                  className={cn({
                    [styles.renderDividerFull]: index !== defendants.length - 1,
                  })}
                >
                  <DefendantInfo
                    defendant={defendant}
                    courtId={workingCase.court?.id}
                    defender={{
                      sessionArrangement: workingCase.sessionArrangements,
                    }}
                    displayAppealExpirationInfo={displayAppealExpirationInfo}
                    displayVerdictViewDate={displayVerdictViewDate}
                    displaySentToPrisonAdminDate={displaySentToPrisonAdminDate}
                    displayOpenCaseReference={displayOpenCaseReference}
                    indictmentRulingDecision={
                      workingCase.indictmentRulingDecision
                    }
                    verdictAppealCase={workingCase.verdictAppealCase}
                  />
                </div>
              ))}
            </div>,
          ]
        : [],
    }
  }

  const cancelledAndDismissedDefendants = (defendant: Defendant): Item => {
    return {
      id: `cancelled-and-dismissed-defendant-item-${defendant.id}`,
      title: (
        <Text variant="h4" as={titleAs}>
          {getHumanReadableCaseIndictmentRulingDecision(
            defendant.indictmentCancelledOrDismissedState?.type,
          )}
        </Text>
      ),
      values: [
        <div key="cancelled-and-dismissed-defendants-grid">
          <Text>{defendant.name}</Text>
          <Text>
            {formatDate(
              defendant.indictmentCancelledOrDismissedState?.time,
              'dd.MM.y',
            )}
          </Text>
        </div>,
      ],
    }
  }

  const indictmentCreated: Item = {
    id: 'indictment-created-item',
    title: strings.indictmentSentToCourt,
    values: [formatDate(workingCase.caseSentToCourtDate, 'PP')],
  }

  const prosecutor = (
    caseType?: CaseType | null,
    onClick?: () => void,
  ): Item => ({
    id: 'prosecutor-item',
    title: isRequestCase(caseType) ? core.prosecutorPerson : strings.prosecutor,
    values: [
      RenderPersonalData({
        name: workingCase.prosecutor?.name,
        email: workingCase.prosecutor?.email,
        onClick,
      }),
    ],
  })

  const prosecutorsOffice: Item = {
    id: 'prosecutors-office-item',
    title: isIndictmentCase(workingCase.type) ? 'Ákæruvald' : 'Sóknaraðili',
    values: [workingCase.prosecutorsOffice?.name || ''],
  }

  const policeCaseNumbers: Item = {
    id: 'police-case-number-item',
    title: core.policeCaseNumber,
    values:
      workingCase.policeCaseNumbers?.map((n) => <Text key={n}>{n}</Text>) || [],
  }

  const court: Item = {
    id: 'court-item',
    title: core.court,
    values: [workingCase.court?.name || ''],
  }

  const courtCaseNumber: Item = {
    id: 'court-case-number-item',
    title: core.courtCaseNumber,
    values: [workingCase.courtCaseNumber],
  }

  const offenses: Item = {
    id: 'offenses-item',
    title: strings.offense,
    values: [
      <>
        {readableIndictmentSubtypes(
          workingCase.policeCaseNumbers,
          workingCase.indictmentSubtypes,
        ).map((subtype, index) => (
          <Text key={`${subtype}-${index}`}>{capitalize(subtype)}</Text>
        ))}
      </>,
    ],
  }

  const judge: Item = {
    id: 'judges-item',
    title: core.judge,
    values: [
      RenderPersonalData({
        name: workingCase.judge?.name,
        email: workingCase.judge?.email,
      }),
    ],
  }

  const caseType: Item = {
    id: 'case-type-item',
    title: core.caseType,
    values: [capitalize(formatCaseType(workingCase.type))],
  }

  const registrar: Item = {
    id: 'registrar-item',
    title: core.registrar,
    values: [
      RenderPersonalData({
        name: workingCase.registrar?.name,
        email: workingCase.registrar?.email,
      }),
    ],
  }

  const requestedCourtDate: Item = {
    id: 'requested-court-date-item',
    title: requestCourtDate.heading,
    values: [
      `${capitalize(
        formatDate(workingCase.requestedCourtDate, 'PPPP', true) ?? '',
      )} eftir kl. ${formatDate(workingCase.requestedCourtDate, TIME_FORMAT)}`,
    ],
  }

  const getMergeCaseValue = () => {
    const mergeCaseId = workingCase.mergeCase?.id
    const internalCourtCaseNumber = workingCase.mergeCase?.courtCaseNumber
    if (internalCourtCaseNumber) {
      const shouldLink =
        Boolean(mergeCaseId) &&
        canDefenceUserOpenLinkedCase(user, workingCase.mergeCase)

      return shouldLink ? (
        <LinkComponent
          href={`${ROUTE_HANDLER_ROUTE}/${mergeCaseId}`}
          key={mergeCaseId}
        >
          {internalCourtCaseNumber}
        </LinkComponent>
      ) : (
        internalCourtCaseNumber
      )
    }

    const externalCourtCaseNumber = workingCase.mergeCaseNumber
    if (externalCourtCaseNumber) {
      return formatMessage(
        {
          id: strings.externalMergeCase,
          defaultMessage: strings.externalMergeCase,
        },
        {
          mergeCaseNumber: externalCourtCaseNumber,
        },
      )
    }

    return undefined
  }

  const mergeCase: Item = {
    id: 'merge-case-item',
    title: strings.indictmentMergedTitle,
    values: [getMergeCaseValue()],
  }

  const mergedCasePoliceCaseNumbers = (mergedCase: WorkingCase): Item => ({
    id: 'merged-case-police-case-number-item',
    title: core.policeCaseNumber,
    values:
      mergedCase.policeCaseNumbers?.map((n) => <Text key={n}>{n}</Text>) || [],
  })

  const mergedCaseCourtCaseNumber = (mergedCase: WorkingCase): Item => ({
    id: 'merged-case-court-case-number-item',
    title: strings.mergedFromTitle,
    values: mergedCase.courtCaseNumber
      ? [
          canDefenceUserOpenLinkedCase(user, mergedCase) ? (
            <LinkComponent
              href={`${ROUTE_HANDLER_ROUTE}/${mergedCase.id}`}
              key={mergedCase.id}
            >
              {mergedCase.courtCaseNumber}
            </LinkComponent>
          ) : (
            mergedCase.courtCaseNumber
          ),
        ]
      : [],
  })

  const mergedCaseProsecutor = (mergedCase: WorkingCase): Item => ({
    id: 'merged-case-prosecutor-item',
    title: isIndictmentCase(mergedCase.type) ? 'Ákæruvald' : 'Sóknaraðili',
    values: [mergedCase.prosecutorsOffice?.name],
  })

  const mergedCaseJudge = (mergedCase: WorkingCase): Item => ({
    id: 'merged-case-judge-item',
    title: core.judge,
    values: [mergedCase.judge?.name],
  })

  const mergedCaseCourt = (mergedCase: WorkingCase): Item => ({
    id: 'merged-case-court-item',
    title: core.court,
    values: [mergedCase.court?.name],
  })

  const splitCaseEntries =
    workingCase.splitCases?.flatMap(
      (splitCase) =>
        splitCase.defendants?.map((defendant) => ({ defendant, splitCase })) ??
        [],
    ) ?? []

  const splitCases: Item = {
    id: 'split-cases-item',
    title: 'Klofinn frá',
    values: isNonEmptyArray(splitCaseEntries)
      ? [
          <div key="split-cases-grid" className={stack({ gap: 2 })}>
            {splitCaseEntries.map(({ defendant, splitCase }) => (
              <div key={`split-cases-grid-${splitCase.id}-${defendant.id}`}>
                <Text>{defendant.name}</Text>
                {/* A defence user is shown every case this one was split into,
                    but can only follow the ones they are a party to. */}
                {canDefenceUserOpenLinkedCase(user, splitCase) ? (
                  <LinkComponent
                    href={`${ROUTE_HANDLER_ROUTE}/${splitCase.id}`}
                  >
                    {splitCase.courtCaseNumber}
                  </LinkComponent>
                ) : (
                  <Text>{splitCase.courtCaseNumber}</Text>
                )}
              </div>
            ))}
          </div>,
        ]
      : [],
  }

  const splitCase: Item = {
    id: 'split-case-item',
    title: 'Klofið frá',
    values: workingCase.splitCase
      ? [
          limitedAccess ? (
            workingCase.splitCase.courtCaseNumber
          ) : (
            <LinkComponent
              href={`${ROUTE_HANDLER_ROUTE}/${workingCase.splitCase.id}`}
              key={workingCase.splitCase.id}
            >
              {workingCase.splitCase.courtCaseNumber}
            </LinkComponent>
          ),
        ]
      : [],
  }

  const appealCaseNumber: Item = {
    id: 'appeal-case-number-item',
    title: core.appealCaseNumberHeading,
    values: [targetAppealCase?.appealCaseNumber],
  }

  const appealAssistant: Item = {
    id: 'appeal-assistant-item',
    title: core.appealAssistantHeading,
    values: [targetAppealCase?.appealAssistant?.name],
  }

  const appealJudges: Item = {
    id: 'appeal-judges-item',
    title: core.appealJudgesHeading,
    values: [
      <>
        {sortByIcelandicAlphabet(
          getAppealJudges(targetAppealCase).map((judge) => judge.name || ''),
        ).map((judge, index) => (
          <Text key={`${judge}_${index}`}>{judge}</Text>
        ))}
      </>,
    ],
  }

  // The prosecutor who argued the verdict appeal before the court of appeals
  const appealProsecutor: Item = {
    id: 'appeal-prosecutor-item',
    title: 'Saksóknari',
    values: [workingCase.appealProsecutor?.name],
  }

  const appealRulingDecision: Item = {
    id: 'appeal-ruling-decision-item',
    title: 'Lyktir',
    values: [getVerdictAppealRulingDecisionLabel(targetAppealCase)],
  }

  const appealRulingDate: Item = {
    id: 'appeal-ruling-date-item',
    title: 'Dagsetning lykta',
    values: [formatDate(targetAppealCase?.appealRulingDate, 'PP')],
  }

  const indictmentReviewer: Item = {
    id: 'indictment-reviewer-item',
    title: strings.indictmentReviewer,
    values: [workingCase.indictmentReviewer?.name],
  }

  const indictmentReviewDecision: Item = {
    id: 'indictment-review-decision-item',
    title: strings.indictmentReviewDecision,
    values: isNonEmptyArray(workingCase.defendants)
      ? workingCase.defendants
          .filter((defendant) => defendant.indictmentReviewDecision)
          .map((defendant) => (
            <Text key={`${defendant.id}-${defendant.indictmentReviewDecision}`}>
              {`${defendant.name} - ${formatMessage(
                {
                  id:
                    defendant.indictmentReviewDecision ===
                    IndictmentCaseReviewDecision.ACCEPT
                      ? strings.reviewTagAccepted
                      : strings.reviewTagAppealed,
                  defaultMessage:
                    defendant.indictmentReviewDecision ===
                    IndictmentCaseReviewDecision.ACCEPT
                      ? strings.reviewTagAccepted
                      : strings.reviewTagAppealed,
                },
                {
                  isFine:
                    workingCase.indictmentRulingDecision ===
                    CaseIndictmentRulingDecision.FINE,
                },
              )}`}
            </Text>
          ))
      : [],
  }

  const indictmentReviewedDate = (date: string): Item => ({
    id: 'indictment-reviewed-date-item',
    title: strings.indictmentReviewedDateTitle,
    values: [formatDate(date, 'PP')],
  })

  const parentCaseValidToDate: Item = {
    id: 'parent-case-valid-to-date-item',
    title: workingCase.parentCase
      ? formatMessage(
          {
            id: core.pastRestrictionCase,
            defaultMessage: core.pastRestrictionCase,
          },
          {
            caseType: workingCase.type,
          },
        )
      : core.arrestDate,
    values: [
      workingCase.parentCase
        ? `${capitalize(
            formatDate(workingCase.parentCase.validToDate, 'PPPP', true) ?? '',
          )} kl. ${formatDate(workingCase.parentCase.validToDate, TIME_FORMAT)}`
        : workingCase.arrestDate
        ? `${capitalize(
            formatDate(workingCase.arrestDate, 'PPPP', true) ?? '',
          )} kl. ${formatDate(workingCase.arrestDate, TIME_FORMAT)}`
        : 'Var ekki skráður',
    ],
  }

  const civilClaimants: Item = {
    id: 'civil-claimant-item',
    title: (
      <Text variant="h4" as={titleAs} marginBottom={2}>
        {capitalize(
          isNonEmptyArray(workingCase.civilClaimants) &&
            workingCase.civilClaimants.length > 1
            ? strings.civilClaimants
            : strings.civilClaimant,
        )}
      </Text>
    ),
    values: isNonEmptyArray(workingCase.civilClaimants)
      ? [
          <div key="civil-claimants-grid" className={stack({ gap: 3 })}>
            {workingCase.civilClaimants.map((civilClaimant, index) => (
              <div
                key={civilClaimant.id}
                className={cn({
                  [styles.renderDividerFull]:
                    isNonEmptyArray(workingCase.civilClaimants) &&
                    index !== workingCase.civilClaimants.length - 1,
                })}
              >
                <CivilClaimantInfo civilClaimant={civilClaimant} />
              </div>
            ))}
          </div>,
        ]
      : [],
  }

  const victims: Item = {
    id: 'victim-item',
    title: (
      <Text variant="h4" as={titleAs} marginBottom={2}>
        {workingCase.victims && workingCase.victims.length > 1
          ? 'Brotaþolar'
          : 'Brotaþoli'}
      </Text>
    ),
    values: isNonEmptyArray(workingCase.victims)
      ? [
          <div key="victims-grid" className={stack({ gap: 3 })}>
            {workingCase.victims.map((victim, index) => (
              <div
                key={victim.id}
                className={cn(stack({ gap: 1 }), {
                  [styles.renderDividerFull]:
                    isNonEmptyArray(workingCase.victims) &&
                    index !== workingCase.victims.length - 1,
                })}
              >
                <VictimInfo victim={victim} />
              </div>
            ))}
          </div>,
        ]
      : [],
  }

  // The cases this one is linked to, as sections rather than items: both
  // indictment cards render exactly this, and building it twice is how they
  // came to disagree about whether to show it at all.
  const linkedCaseSections = [
    ...(isNonEmptyArray(workingCase.mergedCases)
      ? workingCase.mergedCases.map((mergedCase) => ({
          id: mergedCase.id,
          items: [
            mergedCasePoliceCaseNumbers(mergedCase),
            mergedCaseCourtCaseNumber(mergedCase),
            mergedCaseProsecutor(mergedCase),
            mergedCaseJudge(mergedCase),
            mergedCaseCourt(mergedCase),
          ],
          columns: 2 as const,
        }))
      : []),
    ...(isNonEmptyArray(splitCaseEntries)
      ? [
          {
            id: 'split-cases-section',
            items: [splitCases],
            columns: 2 as const,
          },
        ]
      : []),
    ...(workingCase.splitCase
      ? [{ id: 'split-case-section', items: [splitCase], columns: 2 as const }]
      : []),
  ]

  return {
    linkedCaseSections,
    defendants,
    cancelledAndDismissedDefendants,
    indictmentCreated,
    prosecutor,
    prosecutorsOffice,
    policeCaseNumbers,
    court,
    courtCaseNumber,
    offenses,
    judge,
    caseType,
    registrar,
    requestedCourtDate,
    mergeCase,
    mergedCasePoliceCaseNumbers,
    mergedCaseCourtCaseNumber,
    mergedCaseProsecutor,
    mergedCaseJudge,
    mergedCaseCourt,
    appealCaseNumber,
    appealAssistant,
    appealJudges,
    appealProsecutor,
    appealRulingDecision,
    appealRulingDate,
    indictmentReviewer,
    indictmentReviewDecision,
    indictmentReviewedDate,
    parentCaseValidToDate,
    civilClaimants,
    splitCases,
    splitCase,
    victims,
  }
}

export default useInfoCardItems
