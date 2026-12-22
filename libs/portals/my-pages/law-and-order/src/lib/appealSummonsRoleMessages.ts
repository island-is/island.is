import { LawAndOrderAppealSummonsRole } from '@island.is/api/schema'
import { messages } from './messages'

export const appealSummonsRoleMessages = {
  [LawAndOrderAppealSummonsRole.DEFENDANT]: {
    title: messages.chooseDefenderTitle,
    list: messages.defenderList,
    placeholder: messages.chooseDefender,
    required: messages.pleaseChooseALawyer,
  },
  [LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT]: {
    title: messages.chooseLegalRepresentativeTitle,
    list: messages.legalRepresentativeList,
    placeholder: messages.chooseLegalRepresentative,
    required: messages.pleaseChooseALegalRepresentative,
  },
}
