import { defineMessages } from 'react-intl'

export const license = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlr.application:license.general.sectionTitle',
      defaultMessage: 'Skírteini',
      description: 'License',
    },
    title: {
      id: 'aosh.mlr.application:license.general.title',
      defaultMessage: 'Skírteini',
      description: 'License',
    },
    description: {
      id: 'aosh.mlr.application:license.general.description',
      defaultMessage:
        'Vinnuvélaskírteinið þitt er alltaf aðgengilegt sem stafrænt skírteini í island.is appinu. Ef þú vilt getur þú einnig fengið það sent sem plastkort.',
      description:
        'Your work machine license is always available as a digital license in the Ísland.is app. If you want, you can also have it sent to you as a plastic card.',
    },
  }),
  labels: defineMessages({
    plasticCard: {
      id: 'aosh.mlr.application:license.labels.plasticCard',
      defaultMessage: 'Á að senda þér skírteinið sem plastkort?',
      description: 'Should the license be sent to you as a plastic card?',
    },
    deliveryMethod: {
      id: 'aosh.mlr.application:license.labels.deliveryMethod',
      defaultMessage: 'Afhendingarmáti',
      description: 'Delivery method',
    },
    legalDomicile: {
      id: 'aosh.mlr.application:license.labels.legalDomicile',
      defaultMessage: 'Sent á lögheimili ({address})',
      description: 'Sent to legal domicile ({address})',
    },
    legalDomicileUnavailable: {
      id: 'aosh.mlr.application:license.labels.legalDomicileUnavailable',
      defaultMessage: 'Sent á lögheimili',
      description: 'Sent to legal domicile',
    },
    legalDomicileUnavailableSubLabel: {
      id: 'aosh.mlr.application:license.labels.legalDomicileUnavailableSubLabel',
      defaultMessage:
        'Ekki hægt að senda á lögheimili þar sem fullt heimilisfang fannst ekki í Þjóðskrá. Veldu að skrá annað heimilisfang.',
      description:
        'Delivery to legal domicile is not possible as a complete address was not found in Registers Iceland. Choose to enter another address.',
    },
    otherAddress: {
      id: 'aosh.mlr.application:license.labels.otherAddress',
      defaultMessage: 'Skrá annað heimilisfang',
      description: 'Enter another address',
    },
    address: {
      id: 'aosh.mlr.application:license.labels.address',
      defaultMessage: 'Heimilisfang',
      description: 'Address',
    },
    postalCode: {
      id: 'aosh.mlr.application:license.labels.postalCode',
      defaultMessage: 'Póstnúmer',
      description: 'Postal code',
    },
    recipient: {
      id: 'aosh.mlr.application:license.labels.recipient',
      defaultMessage: 'Viðtakandi ef annar en skírteinishafi',
      description: 'Recipient, if other than the license holder',
    },
  }),
}
