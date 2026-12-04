import type { User } from '@island.is/auth-nest-tools'
import {
  AlertMessageTypeEnum,
  AppealSummonsResponse,
  AppealVerdictResponse,
  ItemsTypeEnum,
  JudicialSystemSPClientService,
} from '@island.is/clients/judicial-system-sp'
import type { FormatMessage } from '@island.is/cms-translations'
import { IntlService } from '@island.is/cms-translations'
import type { Locale } from '@island.is/shared/types'
import { isDefined } from '@island.is/shared/utils'
import { Injectable } from '@nestjs/common'
import { PostAppealSummonsChoiceInput } from '../dto/postAppealSummonsChoiceInput'
import {
  mapAppealDecision,
  mapAppealDecisionReverse,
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
    user: User,
    caseId: string,
    locale: Locale,
  ): Promise<Verdict | null> {
    const response = await this.api.getAppealVerdict(caseId, user, locale)

    return response ? this.mapVerdict(response, locale) : null
  }

  async postVerdictAppealDecision(
    user: User,
    input: PostAppealDecisionInput,
    locale: Locale,
  ): Promise<Verdict | null> {
    const response = await this.api.patchAppealVerdict(
      input.caseId,
      user,
      locale,
      mapAppealDecisionReverse(input.choice),
    )

    return response ? this.mapVerdict(response, locale) : null
  }

  private mapVerdict(
    { caseId, title, subtitle, appealDecision, groups }: AppealVerdictResponse,
    locale: Locale,
  ): Verdict {
    return {
      // Keeps it apart from the district court verdict, which shares the type
      cacheId: `${caseId}-court-of-appeals-${locale}`,
      caseId,
      title,
      subtitle: subtitle ?? '',
      appealDecision: mapAppealDecision(appealDecision),
      canAppeal: groups.some((group) =>
        group.items.some((item) => item.type === ItemsTypeEnum.RadioButton),
      ),
      groups: groups.map((group) => ({
        ...group,
        items: group.items.map((item) => ({
          ...item,
          type: mapItemTypes(item.type),
          linkType: mapLinkTypes(item.linkType),
        })),
      })),
    }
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
