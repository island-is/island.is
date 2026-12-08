import { defineMessages } from 'react-intl'

export const conclusion = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlcr.application:conclusion.general.sectionTitle',
      defaultMessage: 'Staðfesting',
      description: 'Confirmation',
    },
    pageTitle: {
      id: 'aosh.mlcr.application:conclusion.general.pageTitle',
      defaultMessage: 'Umsókn móttekin!',
      description: 'Application received!',
    },
    alertTitle: {
      id: 'aosh.mlcr.application:conclusion.general.alertTitle',
      defaultMessage:
        'Umsókn um prentun vinnuvélaskírteinis á plastkorti móttekin.',
      description:
        'Application for printing a work machine license on a plastic card received.',
    },
    accordionTitle: {
      id: 'aosh.mlcr.application:conclusion.general.accordionTitle',
      defaultMessage: 'Hvað gerist næst?',
      description: 'What happens next?',
    },
    accordionText: {
      id: 'aosh.mlcr.application:conclusion.general.accordionText#markdown',
      defaultMessage:
        'Skírteinið verður sett í framleiðslu og sent á það heimilisfang sem þú valdir á næstu dögum.',
      description:
        'The license will be put into production and sent to the address you chose in the coming days.',
    },
  }),
}
