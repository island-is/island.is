import {
  AppealSummonsDataRecipientRoleEnum,
  CounselInfoDefenderChoiceEnum,
  UpdateAppealSummonsDtoDefenderChoiceEnum,
} from '@island.is/clients/judicial-system-sp'
import type { FormatMessage } from '@island.is/cms-translations'
import type { Locale } from '@island.is/shared/types'
import { MessageDescriptor } from 'react-intl'
import {
  AppealSummonsChoice,
  AppealSummonsRole,
} from '../models/law-and-order/appealSummons.model'
import { Choice } from '../models/law-and-order/lawyers.model'
import { m } from '../messages'

const choiceMessages: Record<
  AppealSummonsRole,
  Record<AppealSummonsChoice, MessageDescriptor>
> = {
  [AppealSummonsRole.DEFENDANT]: {
    [AppealSummonsChoice.WAIVE]: m.appealSummonsWaiveDefender,
    [AppealSummonsChoice.CHOOSE]: m.appealSummonsChooseDefender,
  },
  [AppealSummonsRole.CIVIL_CLAIMANT]: {
    [AppealSummonsChoice.WAIVE]: m.appealSummonsWaiveLegalRepresentative,
    [AppealSummonsChoice.CHOOSE]: m.appealSummonsChooseLegalRepresentative,
  },
}

export const mapAppealSummonsChoices = (
  role: AppealSummonsRole,
  formatMessage: FormatMessage,
  locale: Locale,
): Array<Choice> =>
  [AppealSummonsChoice.WAIVE, AppealSummonsChoice.CHOOSE].map((choice) => ({
    cacheId: `${role}-${choice}-${locale}`,
    id: choice,
    label: formatMessage(choiceMessages[role][choice]),
  }))

export const mapAppealSummonsChoiceLabel = (
  role: AppealSummonsRole,
  choice: AppealSummonsChoice,
  formatMessage: FormatMessage,
): string => formatMessage(choiceMessages[role][choice])

export const mapAppealSummonsRole = (
  role: AppealSummonsDataRecipientRoleEnum,
): AppealSummonsRole => {
  switch (role) {
    case AppealSummonsDataRecipientRoleEnum.CIVILCLAIMANT:
      return AppealSummonsRole.CIVIL_CLAIMANT
    case AppealSummonsDataRecipientRoleEnum.DEFENDANT:
      return AppealSummonsRole.DEFENDANT
  }
}

export const mapAppealSummonsCounselChoice = (
  choice?: CounselInfoDefenderChoiceEnum,
): AppealSummonsChoice | undefined => {
  switch (choice) {
    case CounselInfoDefenderChoiceEnum.CHOOSE:
      return AppealSummonsChoice.CHOOSE
    case CounselInfoDefenderChoiceEnum.WAIVE:
      return AppealSummonsChoice.WAIVE
    default:
      return undefined
  }
}

export const mapAppealSummonsChoiceToDto = (
  choice: AppealSummonsChoice,
): UpdateAppealSummonsDtoDefenderChoiceEnum => {
  switch (choice) {
    case AppealSummonsChoice.CHOOSE:
      return UpdateAppealSummonsDtoDefenderChoiceEnum.CHOOSE
    case AppealSummonsChoice.WAIVE:
      return UpdateAppealSummonsDtoDefenderChoiceEnum.WAIVE
  }
}
