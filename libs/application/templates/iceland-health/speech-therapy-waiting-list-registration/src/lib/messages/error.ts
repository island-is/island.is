import { defineMessages } from 'react-intl'

export const errorMessages = defineMessages({
  languageRequired: {
    id: 'stwlr.application:error.languageRequired',
    defaultMessage: 'Vinsamlegast veldu tungumál',
    description: 'Please select a language',
  },
  locationRequired: {
    id: 'stwlr.application:error.locationRequired',
    defaultMessage: 'Vinsamlegast veldu staðsetningu',
    description: 'Please select a location',
  },
  noChildOnWaitingListTitle: {
    id: 'stwlr.application:error.noChildOnWaitingListTitle',
    defaultMessage: 'Ekkert barn bíður samþykkis',
    description: 'No child is awaiting approval',
  },
  noChildOnWaitingListSummary: {
    id: 'stwlr.application:error.noChildOnWaitingListSummary',
    defaultMessage:
      'Ekkert barn í þinni forsjá er á biðlista eftir talþjálfun og bíður samþykkis.',
    description:
      'No child in your custody is on the speech therapy waiting list awaiting approval.',
  },
  optionsUnavailableTitle: {
    id: 'stwlr.application:error.optionsUnavailableTitle',
    defaultMessage: 'Ekki tókst að sækja gögn',
    description: 'Could not fetch data',
  },
  languagesUnavailableSummary: {
    id: 'stwlr.application:error.languagesUnavailableSummary',
    defaultMessage:
      'Engin tungumál fundust hjá Sjúkratryggingum. Vinsamlegast reyndu aftur síðar.',
    description:
      'No languages were found at Icelandic Health Insurance. Please try again later.',
  },
  locationsUnavailableSummary: {
    id: 'stwlr.application:error.locationsUnavailableSummary',
    defaultMessage:
      'Engar staðsetningar fundust hjá Sjúkratryggingum. Vinsamlegast reyndu aftur síðar.',
    description:
      'No locations were found at Icelandic Health Insurance. Please try again later.',
  },
  rejectionReasonsUnavailableSummary: {
    id: 'stwlr.application:error.rejectionReasonsUnavailableSummary',
    defaultMessage:
      'Engar ástæður höfnunar fundust hjá Sjúkratryggingum. Vinsamlegast reyndu aftur síðar.',
    description:
      'No rejection reasons were found at Icelandic Health Insurance. Please try again later.',
  },
  notAwaitingApprovalTitle: {
    id: 'stwlr.application:error.notAwaitingApprovalTitle',
    defaultMessage: 'Ekki er hægt að senda svar',
    description: 'The answer cannot be sent',
  },
  notAwaitingApprovalSummary: {
    id: 'stwlr.application:error.notAwaitingApprovalSummary',
    defaultMessage:
      'Skráning barnsins bíður ekki lengur samþykkis þíns. Þú getur eytt þessari umsókn.',
    description:
      "The child's registration is no longer awaiting your approval. You can delete this application.",
  },
  declineReasonRequired: {
    id: 'stwlr.application:error.declineReasonRequired',
    defaultMessage: 'Vinsamlegast veldu ástæðu',
    description: 'Please choose a reason',
  },
  speechTherapistConfirmationRequired: {
    id: 'stwlr.application:error.speechTherapistConfirmationRequired',
    defaultMessage:
      'Vinsamlegast staðfestu að biðin getur verið lengri ef valinn er talmeinafræðingur',
    description:
      'Please confirm that the wait can be longer if a speech therapist is chosen',
  },
})
