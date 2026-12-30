import { defineMessages } from 'react-intl'

export const applicant = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlcr.application:applicant.general.sectionTitle',
      defaultMessage: 'Umsækjandi',
      description: 'Applicant',
    },
    pageTitle: {
      id: 'aosh.mlcr.application:applicant.general.pageTitle',
      defaultMessage: 'Umsækjandi',
      description: 'Applicant',
    },
  }),
  label: defineMessages({
    alertMessage: {
      id: 'aosh.mlcr.application:applicant.label.alertMessage',
      defaultMessage:
        'Vinsamlegast athugið að þetta er eingöngu að uppfæra upplýsingar fyrir þessa umsókn.',
      description:
        'Please note that this only updates the information for this application.',
    },
  }),
}
