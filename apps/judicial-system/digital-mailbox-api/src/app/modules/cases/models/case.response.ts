import { ApiProperty } from '@nestjs/swagger'

import {
  formatDate,
  normalizeAndFormatNationalId,
} from '@island.is/judicial-system/formatters'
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
  hasAppealSummons?: boolean

  @ApiProperty({ type: Boolean })
  hasAppealSummonsBeenServed?: boolean

  @ApiProperty({ type: [Groups] })
  groups!: Groups[]
}

type Defendant = NonNullable<InternalCaseResponse['defendants']>[number]
type CivilClaimant = NonNullable<InternalCaseResponse['civilClaimants']>[number]

export class CaseResponse {
  @ApiProperty({ type: String })
  caseId!: string

  @ApiProperty({ type: IndictmentCaseData })
  data!: IndictmentCaseData

  static fromInternalCaseResponse(
    internalCase: InternalCaseResponse,
    nationalId: string,
    lang?: string,
  ): CaseResponse {
    const nationalIds = normalizeAndFormatNationalId(nationalId)

    const defendant = (internalCase.defendants ?? []).find(
      (item) => item.nationalId && nationalIds.includes(item.nationalId),
    )
    if (defendant) {
      return CaseResponse.fromDefendant(internalCase, defendant, lang)
    }

    const civilClaimant = (internalCase.civilClaimants ?? []).find(
      (item) => item.nationalId && nationalIds.includes(item.nationalId),
    )
    if (civilClaimant) {
      return CaseResponse.fromCivilClaimant(internalCase, civilClaimant, lang)
    }

    // Party not listed on the payload (e.g. incomplete fixture): keep the
    // defendant-shaped response so information groups still render.
    return CaseResponse.fromDefendant(
      internalCase,
      internalCase.defendants?.[0] ?? {},
      lang,
    )
  }

  private static fromDefendant(
    internalCase: InternalCaseResponse,
    defendant: Defendant,
    lang?: string,
  ): CaseResponse {
    const t = getTranslations(lang)
    const subpoenaDateLog = internalCase.dateLogs?.find(
      (dateLog) => dateLog.dateType === DateType.ARRAIGNMENT_DATE,
    )
    const subpoenaCreatedDate = subpoenaDateLog?.created?.toString() ?? '' //TODO: Change to created from subpoena db entry?
    const subpoenas = defendant.subpoenas ?? []
    // We want to check for the externalPoliceDocumentId here because otherwise the verdict doesn't exist in the mailbox
    const verdict = defendant.verdict?.externalPoliceDocumentId
      ? defendant.verdict
      : undefined

    const latestAppealSummonsService =
      CaseResponse.latestMailboxAppealSummonsService(
        internalCase,
        (service) =>
          Boolean(service.defendantId) &&
          (!defendant.id || service.defendantId === defendant.id),
      )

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
          CaseResponse.informationGroup(internalCase, t),
        ],
      },
    }
  }

  private static fromCivilClaimant(
    internalCase: InternalCaseResponse,
    civilClaimant: CivilClaimant,
    lang?: string,
  ): CaseResponse {
    const t = getTranslations(lang)

    const latestAppealSummonsService =
      CaseResponse.latestMailboxAppealSummonsService(
        internalCase,
        (service) =>
          Boolean(service.civilClaimantId) &&
          (!civilClaimant.id || service.civilClaimantId === civilClaimant.id),
      )

    return {
      caseId: internalCase.id,
      data: {
        caseNumber: `${t.caseNumber} ${internalCase.courtCaseNumber}`,
        hasBeenServed: false,
        hasRuling: false,
        hasRulingBeenServed: false,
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
            label: t.civilClaimant,
            items: [
              [t.name, civilClaimant.name],
              [t.nationalId, civilClaimant.nationalId],
            ].map((item) => ({
              label: item[0] ?? '',
              value: item[1] ?? t.notAvailable,
            })),
          },
          {
            label: t.spokesperson,
            items: [
              [t.name, civilClaimant.appealSpokespersonName],
              [t.email, civilClaimant.appealSpokespersonEmail, 'email'],
              [
                t.phoneNumber,
                civilClaimant.appealSpokespersonPhoneNumber,
                'tel',
              ],
            ].map((item) => ({
              label: item[0] ?? '',
              value: item[1] ?? t.notAvailable,
              linkType: item[2] ?? undefined,
            })),
          },
          CaseResponse.informationGroup(internalCase, t),
        ],
      },
    }
  }

  private static latestMailboxAppealSummonsService(
    internalCase: InternalCaseResponse,
    matchesParty: (service: {
      defendantId?: string
      civilClaimantId?: string
      sentToServiceDate: Date
      externalPoliceDocumentId?: string
      serviceStatus?: string
    }) => boolean,
  ) {
    return (internalCase.verdictAppealCase?.appealSummonses ?? [])
      .flatMap((summons) => summons.services ?? [])
      .filter(
        (service) =>
          Boolean(service.externalPoliceDocumentId) && matchesParty(service),
      )
      .sort(
        (a, b) =>
          new Date(b.sentToServiceDate).getTime() -
          new Date(a.sentToServiceDate).getTime(),
      )[0]
  }

  private static informationGroup(
    internalCase: InternalCaseResponse,
    t: ReturnType<typeof getTranslations>,
  ): Groups {
    return {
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
    }
  }
}
