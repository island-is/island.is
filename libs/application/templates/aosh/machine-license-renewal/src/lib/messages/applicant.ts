import { defineMessages } from 'react-intl'

export const applicant = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlr.application:applicant.general.sectionTitle',
      defaultMessage: 'Umsækjandi',
      description: 'Applicant',
    },
    title: {
      id: 'aosh.mlr.application:applicant.general.title',
      defaultMessage: 'Umsækjandi',
      description: 'Applicant',
    },
  }),
  labels: defineMessages({
    alertMessage: {
      id: 'aosh.mlr.application:applicant.labels.alertMessage',
      defaultMessage:
        'Vinsamlegast athugið að þetta er eingöngu að uppfæra upplýsingar fyrir þessa umsókn.',
      description:
        'Please note that this only updates the information for this application.',
    },
  }),
}
