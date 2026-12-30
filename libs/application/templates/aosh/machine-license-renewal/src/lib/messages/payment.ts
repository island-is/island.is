import { defineMessages } from 'react-intl'

export const payment = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlr.application:payment.general.sectionTitle',
      defaultMessage: 'Greiðsla',
      description: 'Payment',
    },
  }),
  errors: defineMessages({
    paymentNotReceived: {
      id: 'aosh.mlr.application:payment.errors.paymentNotReceived',
      defaultMessage:
        'Greiðslan hefur ekki enn borist Vinnueftirlitinu. Vinsamlegast reyndu aftur eftir smá stund.',
      description:
        'The Administration of Occupational Safety and Health has not yet received the payment. Please try again in a moment.',
    },
    applicationNotAccepted: {
      id: 'aosh.mlr.application:payment.errors.applicationNotAccepted',
      defaultMessage:
        'Vinnueftirlitið gat ekki tekið við umsókninni. Vinsamlegast hafðu samband við Vinnueftirlitið.',
      description:
        'The Administration of Occupational Safety and Health could not accept the application. Please contact the Administration of Occupational Safety and Health.',
    },
  }),
}
