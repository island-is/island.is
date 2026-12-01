import { ApiProperty } from '@nestjs/swagger'

import { formatDate } from '@island.is/judicial-system/formatters'
import {
  DateType,
  isSuccessfulServiceStatus,
  isSuccessfulVerdictServiceStatus,
  UserRole,
} from '@island.is/judicial-system/types'

import { InternalCaseResponse } from './internal/internalCase.response'
import { Groups } from './shared/groups.model'
import { getTranslations } from './utils/translations.strings'

class IndictmentCaseData {
  @ApiProperty({ type: String })
  caseNumber!: string

  @ApiProperty({ type: Boolean })
  hasBeenServed?: boolean

  @ApiProperty({ type: Boolean })
  hasRuling?: boolean

  @ApiProperty({ type: Boolean })
  hasRulingBeenServed?: boolean

  @ApiProperty({ type: Boolean })
  hasAppealVerdict?: boolean

  @ApiProperty({ type: Boolean })
  hasAppealVerdictBeenServed?: boolean

  @ApiProperty({ type: Boolean })
  hasAppealSummons?: boolean

  @ApiProperty({ type: Boolean })
  hasAppealSummonsBeenServed?: boolean

  @ApiProperty({ type: [Groups] })
  groups!: Groups[]
}

export class CaseResponse {
  @ApiProperty({ type: String })
  caseId!: string

  @ApiProperty({ type: IndictmentCaseData })
  data!: IndictmentCaseData

  static fromInternalCaseResponse(
    internalCase: InternalCaseResponse,
    lang?: string,
  ): CaseResponse {
    const t = getTranslations(lang)
    const defendant = internalCase.defendants?.[0] ?? {}
    const subpoenaDateLog = internalCase.dateLogs?.find(
      (dateLog) => dateLog.dateType === DateType.ARRAIGNMENT_DATE,
    )
    const subpoenaCreatedDate = subpoenaDateLog?.created?.toString() ?? '' //TODO: Change to created from subpoena db entry?
    const subpoenas = defendant.subpoenas ?? []
    // We want to check for the externalPoliceDocumentId here because otherwise the verdict doesn't exist in the mailbox
    const verdict = defendant.verdict?.externalPoliceDocumentId
      ? defendant.verdict
      : undefined

    // Same as the verdict: without the police document id the appeal verdict
    // does not exist in the mailbox
    const appealVerdict = defendant.appealVerdict?.externalPoliceDocumentId
      ? defendant.appealVerdict
      : undefined

    const appealSummonsServices = (
      internalCase.verdictAppealCase?.appealSummonses ?? []
    ).flatMap((summons) =>
      (summons.services ?? []).filter(
        (service) =>
          Boolean(service.externalPoliceDocumentId) &&
          Boolean(service.defendantId) &&
          (!defendant.id || service.defendantId === defendant.id),
      ),
    )
    const latestAppealSummonsService = [...appealSummonsServices].sort(
      (a, b) =>
        new Date(b.sentToServiceDate).getTime() -
        new Date(a.sentToServiceDate).getTime(),
    )[0]

    return {
      caseId: internalCase.id,
      data: {
        caseNumber: `${t.caseNumber} ${internalCase.courtCaseNumber}`,
        // TODO: Rename to hasSubpoenaBeenServed?
        hasBeenServed:
          subpoenas.length > 0
            ? isSuccessfulServiceStatus(subpoenas[0].serviceStatus)
            : false,
        hasRuling: Boolean(verdict),
        hasRulingBeenServed: verdict?.serviceStatus
          ? isSuccessfulServiceStatus(verdict.serviceStatus)
          : false,
        hasAppealVerdict: Boolean(appealVerdict),
        hasAppealVerdictBeenServed: appealVerdict?.serviceStatus
          ? isSuccessfulVerdictServiceStatus(appealVerdict.serviceStatus)
          : false,
        hasAppealSummons: Boolean(
          latestAppealSummonsService?.externalPoliceDocumentId,
        ),
        hasAppealSummonsBeenServed: latestAppealSummonsService?.serviceStatus
          ? isSuccessfulVerdictServiceStatus(
              latestAppealSummonsService.serviceStatus,
            )
          : false,
        groups: [
          {
            label: t.defendant,
            items: [
              [t.name, defendant.name],
              [t.nationalId, defendant.nationalId],
              [t.address, defendant.address],
              [t.subpoenaSent, formatDate(subpoenaCreatedDate, 'PP')],
            ].map((item) => ({
              label: item[0] ?? '',
              value: item[1] ?? t.notAvailable,
            })),
          },
          {
            label: t.defender,
            items: [
              [t.name, defendant.defenderName],
              [t.email, defendant.defenderEmail, 'email'],
              [t.phoneNumber, defendant.defenderPhoneNumber, 'tel'],
            ].map((item) => ({
              label: item[0] ?? '',
              value: item[1] ?? t.notAvailable,
              linkType: item[2] ?? undefined,
            })),
          },
          {
            label: t.information,
            items: [
              {
                label: t.type,
                value: t.indictment,
              },
              {
                label: t.courtCaseNumber,
                value: internalCase.courtCaseNumber,
              },
              {
                label: t.court,
                value: internalCase.court.name,
              },
              {
                label:
                  internalCase.judge?.role === UserRole.DISTRICT_COURT_ASSISTANT
                    ? t.districtCourtAssistant
                    : t.judge,
                value: internalCase.judge?.name ?? t.notAvailable,
              },
              {
                label: t.institution,
                value: internalCase.prosecutorsOffice.name,
              },
              {
                label: t.prosecutor,
                value: internalCase.prosecutor.name,
              },
            ],
          },
        ],
      },
    }
  }
}
