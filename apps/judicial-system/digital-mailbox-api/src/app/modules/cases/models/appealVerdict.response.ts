import { ApiProperty } from '@nestjs/swagger'

import {
  formatDate,
  getRulingInstructionItems,
  getVerdictAppealDecision,
} from '@island.is/judicial-system/formatters'
import {
  districtCourtOnlyInformationForDefendant,
  getDefendantServiceDate,
  getIndictmentAppealDeadline,
  VerdictAppealDecision,
} from '@island.is/judicial-system/types'

import { InternalCaseResponse } from './internal/internalCase.response'
import { Groups } from './shared/groups.model'
import { getTranslations } from './utils/translations.strings'

export class AppealVerdictResponse {
  @ApiProperty({ type: String })
  caseId!: string

  @ApiProperty({ type: String })
  title!: string

  @ApiProperty({ type: String })
  subtitle?: string

  @ApiProperty({ type: [Groups] })
  groups?: Groups[]

  @ApiProperty({ type: String })
  appealDecision?: VerdictAppealDecision

  static fromInternalCaseResponse(
    internalCase: InternalCaseResponse,
    nationalId: string,
    lang?: string,
  ): AppealVerdictResponse {
    const t = getTranslations(lang)

    const defendant =
      internalCase.defendants?.find((def) => def.nationalId === nationalId) ||
      internalCase.defendants?.[0]

    const appealVerdict = defendant?.appealVerdict
    const appealCase = internalCase.verdictAppealCase

    // The appeal deadline is the same window as for a verdict that is not a
    // fine, counted from the service date or, when no service is required,
    // from the Court of Appeals ruling date.
    const baseDate = getDefendantServiceDate({
      verdict: appealVerdict,
      fallbackDate: appealCase?.appealRulingDate,
    })

    const appealDeadlineResult = baseDate
      ? getIndictmentAppealDeadline({ baseDate })
      : undefined
    const appealDeadline = appealDeadlineResult?.deadlineDate
    const isAppealDeadlineExpired =
      appealDeadlineResult?.isDeadlineExpired ?? false

    // Radios only when a deadline can be computed; otherwise PATCH would
    // reject for a missing service/ruling date while the UI still offered a choice.
    const canChooseAppealDecision =
      Boolean(appealVerdict) && Boolean(baseDate) && !isAppealDeadlineExpired
    const canShowRecordedAppealDecision =
      Boolean(appealVerdict) && Boolean(baseDate) && isAppealDeadlineExpired

    // A Court of Appeals verdict must not deliver district-court instructions,
    // including values saved before the checkbox list hid them.
    const rulingInstructionsItems = getRulingInstructionItems(
      (appealVerdict?.serviceInformationForDefendant ?? []).filter(
        (information) =>
          !districtCourtOnlyInformationForDefendant.has(information),
      ),
      lang,
    )

    return {
      caseId: internalCase.id,
      title: t.rulingTitle,
      appealDecision: appealVerdict?.appealDecision,
      groups: [
        {
          label: t.rulingTitle,
          items: [
            [
              t.rulingDate,
              appealCase?.appealRulingDate
                ? formatDate(appealCase.appealRulingDate)
                : t.notAvailable,
            ],
            [t.court, t.courtOfAppeals],
            [t.caseNumber, appealCase?.appealCaseNumber || t.notAvailable],
            ...(appealVerdict
              ? [
                  [
                    t.appealDeadline,
                    appealDeadline
                      ? formatDate(appealDeadline)
                      : t.notAvailable,
                  ],
                ]
              : []),
            ...(canShowRecordedAppealDecision
              ? [
                  [
                    t.appealDecision,
                    getVerdictAppealDecision(appealVerdict?.appealDecision),
                  ],
                ]
              : []),
          ].map((item) => ({
            label: item[0],
            value: item[1],
          })),
        },
        {
          label: t.ruling,
          items: [
            {
              value: appealCase?.appealConclusion ?? '',
              type: 'text',
            },
          ],
        },
        ...(canChooseAppealDecision
          ? [
              {
                label: t.appealDecision,
                items: [
                  {
                    value: t.appealDecisionText,
                    type: 'text' as const,
                  },
                  {
                    label: t.appealDecisionPostpone,
                    value: VerdictAppealDecision.POSTPONE,
                    type: 'radioButton' as const,
                  },
                  {
                    label: t.appealDecisionAccept,
                    value: VerdictAppealDecision.ACCEPT,
                    type: 'radioButton' as const,
                  },
                ],
              },
            ]
          : []),
        {
          label: t.rulingInstructions,
          items: rulingInstructionsItems,
        },
      ],
    }
  }
}
