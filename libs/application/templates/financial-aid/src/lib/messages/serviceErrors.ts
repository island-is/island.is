import { defineMessages } from 'react-intl'

export const serviceErrors = {
  createApplication: defineMessages({
    title: {
      id: 'fa.application:section.serviceErrors.createApplication.title',
      defaultMessage: 'Villa kom upp',
      description: 'Title of the createApplication error',
    },
    summary: {
      id: 'fa.application:section.serviceErrors.createApplication.summary',
      defaultMessage: 'Ekki tókst að senda inn umsóknina',
      description: 'Summary of the createApplication error',
    },
  }),
  veita: defineMessages({
    title: {
      id: 'fa.application:section.serviceErrors.veita.title',
      defaultMessage: 'Villa kom upp',
      description: 'Title of veita error',
    },
    summary: {
      id: 'fa.application:section.serviceErrors.veita.summary',
      defaultMessage: 'Eitthvað fór úrskeiðis við að sækja gögn',
      description: 'Summary of the veita error',
    },
  }),
  submitAdditionalDocuments: defineMessages({
    title: {
      id: 'fa.application:section.serviceErrors.submitAdditionalDocuments.title',
      defaultMessage: 'Villa kom upp',
      description: 'Title of the submitAdditionalDocuments error',
    },
    summary: {
      id: 'fa.application:section.serviceErrors.submitAdditionalDocuments.summary',
      defaultMessage: 'Ekki tókst að senda inn gögnin. Reyndu aftur síðar.',
      description: 'Summary of the submitAdditionalDocuments error',
    },
  }),
  // TODO: Have the wording reviewed (and added to Contentful) before release.
  existingApplication: defineMessages({
    title: {
      id: 'fa.application:section.serviceErrors.existingApplication.title',
      defaultMessage: 'Þú átt nú þegar umsókn',
      description:
        'Title of the error when the applicant already has an application in the current period',
    },
    summary: {
      id: 'fa.application:section.serviceErrors.existingApplication.summary',
      defaultMessage:
        'Þú hefur nú þegar sótt um fjárhagsaðstoð hjá sveitarfélaginu fyrir þetta tímabil. Þú getur fylgst með stöðu umsóknarinnar á Mínum síðum. Hafðu samband við sveitarfélagið ef þú hefur spurningar.',
      description:
        'Summary of the error when the applicant already has an application in the current period',
    },
  }),
  tax: defineMessages({
    title: {
      id: 'fa.application:section.serviceErrors.tax.title',
      defaultMessage: 'Villa kom upp',
      description: 'Title of the tax error',
    },
    summary: {
      id: 'fa.application:section.serviceErrors.tax.summary',
      defaultMessage: 'Eitthvað fór úrskeiðis við að sækja skattagögn',
      description: 'Summary of the tax error',
    },
  }),
}
