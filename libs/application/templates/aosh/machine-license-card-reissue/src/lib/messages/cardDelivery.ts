import { defineMessages } from 'react-intl'

export const cardDelivery = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlcr.application:cardDelivery.general.sectionTitle',
      defaultMessage: 'Afhendingarmáti',
      description: 'Delivery method',
    },
    pageTitle: {
      id: 'aosh.mlcr.application:cardDelivery.general.pageTitle',
      defaultMessage: 'Afhendingarmáti',
      description: 'Delivery method',
    },
    description: {
      id: 'aosh.mlcr.application:cardDelivery.general.description',
      defaultMessage:
        'Vinsamlegast veldu afhendingarmáta. Skírteinið er alltaf aðgengilegt í gegnum island.is appið óháð því hvaða afhendingarmáti er valinn.',
      description:
        'Please choose a delivery method. The license is always available in the Ísland.is app, regardless of the delivery method chosen.',
    },
  }),
  labels: defineMessages({
    currentAddress: {
      id: 'aosh.mlcr.application:cardDelivery.labels.currentAddress',
      defaultMessage: 'Sent á lögheimili ({address})',
      description: 'Sent to legal domicile ({address})',
    },
    currentAddressUnavailable: {
      id: 'aosh.mlcr.application:cardDelivery.labels.currentAddressUnavailable',
      defaultMessage: 'Sent á lögheimili',
      description: 'Sent to legal domicile',
    },
    currentAddressUnavailableSubLabel: {
      id: 'aosh.mlcr.application:cardDelivery.labels.currentAddressUnavailableSubLabel',
      defaultMessage:
        'Ekki hægt að senda á lögheimili þar sem fullt heimilisfang fannst ekki í Þjóðskrá. Veldu að skrá annað heimilisfang.',
      description:
        'Delivery to legal domicile is not possible as a complete address was not found in Registers Iceland. Choose to enter another address.',
    },
    otherAddress: {
      id: 'aosh.mlcr.application:cardDelivery.labels.otherAddress',
      defaultMessage: 'Skrá annað heimilisfang',
      description: 'Enter another address',
    },
    address: {
      id: 'aosh.mlcr.application:cardDelivery.labels.address',
      defaultMessage: 'Heimilisfang',
      description: 'Address',
    },
    postalCode: {
      id: 'aosh.mlcr.application:cardDelivery.labels.postalCode',
      defaultMessage: 'Póstnúmer',
      description: 'Postal code',
    },
    recipient: {
      id: 'aosh.mlcr.application:cardDelivery.labels.recipient',
      defaultMessage: 'Viðtakandi ef annar en skírteinishafi',
      description: 'Recipient, if other than the license holder',
    },
  }),
}
