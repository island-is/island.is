import type { User } from '@island.is/auth-nest-tools'
import {
  AlertMessageTypeEnum,
  AppealSummonsResponse,
  JudicialSystemSPClientService,
} from '@island.is/clients/judicial-system-sp'
import type { FormatMessage } from '@island.is/cms-translations'
import { IntlService } from '@island.is/cms-translations'
import type { Locale } from '@island.is/shared/types'
import { isDefined } from '@island.is/shared/utils'
import { Injectable, NotImplementedException } from '@nestjs/common'
import { PostAppealSummonsChoiceInput } from '../dto/postAppealSummonsChoiceInput'
import {
  mapAppealSummonsChoiceLabel,
  mapAppealSummonsChoices,
  mapAppealSummonsChoiceToDto,
  mapAppealSummonsCounselChoice,
  mapAppealSummonsRole,
  mapItemTypes,
  mapLinkTypes,
} from '../mappers'
import { PostAppealDecisionInput } from '../dto/postVerdictAppealDecisionInput.model'
import {
  AppealSummons,
  AppealSummonsRole,
} from '../models/law-and-order/appealSummons.model'
import { Lawyers } from '../models/law-and-order/lawyers.model'
import { Verdict } from '../models/law-and-order/verdict.model'
import { NAMESPACE } from '../types/constants'

const AWAITING_CLIENT =
  'Waiting for the Court of Appeals verdict endpoints in digital-mailbox-api'

@Injectable()
export class CourtOfAppealsService {
  constructor(
    private api: JudicialSystemSPClientService,
    private readonly intlService: IntlService,
  ) {}

  async getAppealSummons(
    user: User,
    caseId: string,
    locale: Locale,
  ): Promise<AppealSummons | null> {
    const { formatMessage } = await this.intlService.useIntl(NAMESPACE, locale)
    const response = await this.api.getAppealSummons(caseId, user, locale)

    return response
      ? this.mapAppealSummons(response, formatMessage, locale)
      : null
  }

  async postAppealSummonsChoice(
    user: User,
    input: PostAppealSummonsChoiceInput,
    locale: Locale,
  ): Promise<AppealSummons | null> {
    const { formatMessage } = await this.intlService.useIntl(NAMESPACE, locale)
    const response = await this.api.patchAppealSummons(
      {
        caseId: input.caseId,
        updateAppealSummonsDto: {
          defenderChoice: mapAppealSummonsChoiceToDto(input.choice),
          defenderNationalId: input.lawyersNationalId,
        },
        locale,
      },
      user,
    )

    return response
      ? this.mapAppealSummons(response, formatMessage, locale)
      : null
  }

  async getLawyers(
    user: User,
    role: AppealSummonsRole,
    locale: Locale,
  ): Promise<Lawyers> {
    const { formatMessage } = await this.intlService.useIntl(NAMESPACE, locale)
    const defenders = await this.api.getCourtOfAppealsLawyers(user)

    return {
      lawyers: (defenders ?? []).map((defender) => ({
        title: [defender.name, defender.practice].filter(isDefined).join(', '),
        nationalId: defender.nationalId,
      })),
      choices: mapAppealSummonsChoices(role, formatMessage, locale),
    }
  }

  async getVerdict(
    _user: User,
    _caseId: string,
    _locale: Locale,
  ): Promise<Verdict | null> {
    throw new NotImplementedException(AWAITING_CLIENT)
  }

  async postVerdictAppealDecision(
    _user: User,
    _input: PostAppealDecisionInput,
    _locale: Locale,
  ): Promise<Verdict | null> {
    throw new NotImplementedException(AWAITING_CLIENT)
  }

  private mapAppealSummons(
    { caseId, data, counselInfo }: AppealSummonsResponse,
    formatMessage: FormatMessage,
    locale: Locale,
  ): AppealSummons {
    const role = mapAppealSummonsRole(data.recipientRole)
    const choice = mapAppealSummonsCounselChoice(counselInfo?.defenderChoice)

    return {
      cacheId: `${caseId}${locale}`,
      caseId,
      role,
      hasBeenServed: data.hasBeenServed,
      hasChosen: data.hasChosenCounsel,
      choice,
      chosenLawyer: choice
        ? [
            mapAppealSummonsChoiceLabel(role, choice, formatMessage),
            counselInfo?.defenderName,
          ]
            .filter(isDefined)
            .join(', ')
        : undefined,
      canEditChoice: counselInfo?.canEdit,
      courtContactInfo: counselInfo?.courtContactInfo,
      groups: data.groups.map((group) => ({
        ...group,
        items: group.items.map((item) => ({
          ...item,
          type: mapItemTypes(item.type),
          linkType: mapLinkTypes(item.linkType),
        })),
      })),
      confirmation: data.alerts?.find(
        (alert) => alert.type === AlertMessageTypeEnum.Success,
      )?.message,
      description: data.subtitle,
      information: data.appealSummonsInfoText,
    }
  }
}
