import { defineMessages } from 'react-intl'

export const conclusion = {
  general: defineMessages({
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
      id: 'aosh.mlr.application:conclusion.general.expandableDescription#markdown',
      defaultMessage:
        'Vinnueftirlitið fer yfir umsóknina. Þegar umsóknin hefur verið samþykkt verða uppfærðu réttindin sýnileg undir Skírteini í appinu og á Mínum síðum, og skírteinið sent sem plastkort á heimilisfang ef óskað var eftir því. Þú færð tilkynningu þegar umsóknin hefur verið afgreidd.',
      description:
        'The Administration of Occupational Safety and Health reviews the application. Once the application is approved, the updated rights will be visible under Licenses on My Pages and in the app, and a plastic card will be sent to your address if requested. You will be notified when the application has been processed.',
    },
  }),
  approved: defineMessages({
    title: {
      id: 'aosh.mlr.application:conclusion.approved.title',
      defaultMessage: 'Vinnuvélaréttindin þín voru endurnýjuð',
      description: 'Your work machine rights have been renewed',
    },
    alertTitle: {
      id: 'aosh.mlr.application:conclusion.approved.alertTitle',
      defaultMessage:
        'Þú finnur uppfærðu réttindin undir Skírteini í appinu og á Mínum síðum.',
      description:
        'You can find your updated rights under Licenses on My Pages and under Wallet in the app.',
    },
  }),
  rejected: defineMessages({
    title: {
      id: 'aosh.mlr.application:conclusion.rejected.title',
      defaultMessage: 'Umsókn um endurnýjun hafnað',
      description: 'Renewal application rejected',
    },
    alertTitle: {
      id: 'aosh.mlr.application:conclusion.rejected.alertTitle',
      defaultMessage:
        'Umsókn þinni um endurnýjun vinnuvélaskírteinis hefur verið hafnað þar sem gögn eru ófullnægjandi.',
      description:
        'Your machine license renewal has been rejected because the documents were insufficient.',
    },
  }),
}
