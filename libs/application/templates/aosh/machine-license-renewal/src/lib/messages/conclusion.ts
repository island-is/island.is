import { defineMessages } from 'react-intl'

export const conclusion = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlr.application:conclusion.general.sectionTitle',
      defaultMessage: 'Staðfesting',
      description: 'Confirmation',
    },
    title: {
      id: 'aosh.mlr.application:conclusion.general.title',
      defaultMessage: 'Umsókn móttekin!',
      description: 'Application received!',
    },
    alertTitle: {
      id: 'aosh.mlr.application:conclusion.general.alertTitle',
      defaultMessage: 'Umsókn um endurnýjun vinnuvélaréttinda móttekin.',
      description: 'Application for renewal of work machine rights received.',
    },
    expandableHeader: {
      id: 'aosh.mlr.application:conclusion.general.expandableHeader',
      defaultMessage: 'Hvað gerist næst?',
      description: 'What happens next?',
    },
    expandableDescription: {
      id:
        'aosh.mlr.application:conclusion.general.expandableDescription#markdown',
      defaultMessage:
        'Uppfært skírteini verður sýnilegt á mínum síðum, í appinu og einnig sent á heimilisfang ef óskað var eftir því. Tilkynning verður send þegar skírteinið hefur verið gert aðgengilegt.',
      description:
        'The updated license will be visible on My Pages, in the app, and also sent to your address if requested. A notification will be sent once the license has been made available.',
    },
  }),
}
