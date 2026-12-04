import { defineMessages } from 'react-intl'

export const otherInformationMessages = defineMessages({
  sectionTitle: {
    id: 'stwlr.application:otherInformation.sectionTitle',
    defaultMessage: 'Aðrar upplýsingar',
    description: 'Other information',
  },
  description: {
    id: 'stwlr.application:otherInformation.description#markdown',
    defaultMessage:
      'Til að tryggja sem besta þjónustu biðjum við þig um að fylla út nokkrar viðbótarupplýsingar.\n\nVal á tungumáli og sveitarfélagi er skylda. Val á talmeinafræðingi og fjarþjálfun er valkvætt. Hægt er að velja einn eða fleiri valkosti fyrir þjálfun, þar á meðal sveitarfélag, talmeinafræðing og/eða fjarþjálfun.',
    description:
      'To ensure the best possible service, we ask you to fill in some additional information.\n\nSelecting a language and a municipality is required. Selecting a speech pathologist and remote therapy is optional. You can select one or more options for therapy, including municipality, speech pathologist and/or remote therapy.',
  },
  language: {
    id: 'stwlr.application:otherInformation.language',
    defaultMessage: 'Tungumál',
    description: 'Language',
  },
  languageDescription: {
    id: 'stwlr.application:otherInformation.languageDescription',
    defaultMessage:
      'Veldu þau tungumál sem barnið talar. Þú getur valið fleiri en eitt. Ef barnið getur talað íslensku, þótt það tali líka önnur tungumál, er mikilvægt að íslenska sé einnig valin. Upplýsingarnar nýtast til að tryggja að barnið fái viðeigandi talþjálfun.',
    description:
      'Select the languages the child speaks. You can select more than one. If the child can speak Icelandic, even if they also speak other languages, it is important that Icelandic is also selected. This information is used to ensure that the child receives appropriate speech therapy.',
  },
  languageSelectionTitle: {
    id: 'stwlr.application:otherInformation.languageSelectionTitle',
    defaultMessage: 'Tungumál {index}',
    description: 'Language {index}',
  },
  languagePlaceholder: {
    id: 'stwlr.application:otherInformation.languagePlaceholder',
    defaultMessage: 'Veldu tungumál',
    description: 'Select language',
  },
  addLanguage: {
    id: 'stwlr.application:otherInformation.addLanguage',
    defaultMessage: 'Bæta við tungumáli',
    description: 'Add language',
  },
  removeLanguage: {
    id: 'stwlr.application:otherInformation.removeLanguage',
    defaultMessage: 'Fjarlægja tungumál',
    description: 'Remove language',
  },

  location: {
    id: 'stwlr.application:otherInformation.location',
    defaultMessage: 'Staðsetning þjónustu',
    description: 'Service location',
  },
  locationDescription: {
    id: 'stwlr.application:otherInformation.locationDescription',
    defaultMessage:
      'Hér getur þú valið eitt eða fleiri sveitarfélög þar sem talþjálfun er í boði og þú óskar eftir að sækja þjónustu.',
    description:
      'Here you can select one or more municipalities where speech therapy is available and where you wish to receive the service.',
  },
  locationSelectionTitle: {
    id: 'stwlr.application:otherInformation.locationSelectionTitle',
    defaultMessage: 'Staðsetning {index}',
    description: 'Location {index}',
  },
  locationPlaceholder: {
    id: 'stwlr.application:otherInformation.locationPlaceholder',
    defaultMessage: 'Veldu staðsetningu',
    description: 'Select location',
  },
  addLocation: {
    id: 'stwlr.application:otherInformation.addLocation',
    defaultMessage: 'Bæta við staðsetningu',
    description: 'Add location',
  },
  removeLocation: {
    id: 'stwlr.application:otherInformation.removeLocation',
    defaultMessage: 'Fjarlægja staðsetningu',
    description: 'Remove location',
  },

  speechPathologist: {
    id: 'stwlr.application:otherInformation.speechPathologist',
    defaultMessage: 'Val um talmeinafræðing (valkvætt)',
    description: 'Choice of speech pathologist (optional)',
  },
  speechPathologistDescription: {
    id: 'stwlr.application:otherInformation.speechPathologistDescription',
    defaultMessage:
      'Hér getur þú valið talmeinafræðing, bent er á að ef valinn er ákveðinn talmeinafræðingur þá getur það valdið lengri bið á biðlista.',
    description:
      'Here you can select a speech pathologist. Please note that selecting a specific speech pathologist may result in a longer wait on the waiting list.',
  },
  speechPathologistSelectionTitle: {
    id: 'stwlr.application:otherInformation.speechPathologistSelectionTitle',
    defaultMessage: 'Talmeinafræðingur',
    description: 'Speech pathologist',
  },
  speechPathologistPlaceholder: {
    id: 'stwlr.application:otherInformation.speechPathologistPlaceholder',
    defaultMessage: 'Veldu talmeinafræðing',
    description: 'Select speech pathologist',
  },
  speechPathologistConfirmation: {
    id: 'stwlr.application:otherInformation.speechPathologistConfirmation',
    defaultMessage:
      'Ég samþykki að biðin getur verið lengri ef ég vel talmeinafræðing',
    description:
      'I accept that the wait may be longer if I select a speech pathologist',
  },
  remoteTherapy: {
    id: 'stwlr.application:otherInformation.remoteTherapy',
    defaultMessage: 'Fjarþjálfun',
    description: 'Remote therapy',
  },
  remoteTherapyDescription: {
    id: 'stwlr.application:otherInformation.remoteTherapyDescription',
    defaultMessage: 'Fjarþjálfun fer fram í gegnum fjarfundarbúnað í tölvu.',
    description:
      'Remote therapy takes place through video conferencing on a computer.',
  },
  remoteTherapyConfirmation: {
    id: 'stwlr.application:otherInformation.remoteTherapyConfirmation',
    defaultMessage: 'Ég óska eftir fjarþjálfun ef hún býðst',
    description: 'I would like remote therapy if it is offered',
  },
})
