import { defineMessages } from 'react-intl'

export const overview = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlcr.application:overview.general.sectionTitle',
      defaultMessage: 'Yfirlit',
      description: 'Overview',
    },
    pageTitle: {
      id: 'aosh.mlcr.application:overview.general.pageTitle',
      defaultMessage: 'Yfirlit skráningar',
      description: 'Registration overview',
    },
    description: {
      id: 'aosh.mlcr.application:overview.general.description',
      defaultMessage:
        'Vinsamlegast farðu vel yfir allar upplýsingar hér að neðan áður en skráningin er send.',
      description:
        'Please review all information below carefully before submitting your registration.',
    },
    submit: {
      id: 'aosh.mlcr.application:overview.general.submit',
      defaultMessage: 'Senda inn umsókn',
      description: 'Submit application',
    },
  }),
  applicant: defineMessages({
    title: {
      id: 'aosh.mlcr.application:overview.applicant.title',
      defaultMessage: 'Umsækjandi',
      description: 'Applicant',
    },
    name: {
      id: 'aosh.mlcr.application:overview.applicant.name',
      defaultMessage: 'Nafn: {value}',
      description: 'Name: {value}',
    },
    nationalId: {
      id: 'aosh.mlcr.application:overview.applicant.nationalId',
      defaultMessage: 'Kennitala: {value}',
      description: 'National ID: {value}',
    },
    address: {
      id: 'aosh.mlcr.application:overview.applicant.address',
      defaultMessage: 'Lögheimili: {value}',
      description: 'Legal domicile: {value}',
    },
    email: {
      id: 'aosh.mlcr.application:overview.applicant.email',
      defaultMessage: 'Netfang: {value}',
      description: 'Email: {value}',
    },
    phone: {
      id: 'aosh.mlcr.application:overview.applicant.phone',
      defaultMessage: 'Símanúmer: {value}',
      description: 'Phone number: {value}',
    },
  }),
  cardDelivery: defineMessages({
    title: {
      id: 'aosh.mlcr.application:overview.cardDelivery.title',
      defaultMessage: 'Afhendingarmáti',
      description: 'Delivery method',
    },
    currentAddress: {
      id: 'aosh.mlcr.application:overview.cardDelivery.currentAddress',
      defaultMessage: 'Sent á lögheimili ({value})',
      description: 'Sent to legal domicile ({value})',
    },
    otherAddress: {
      id: 'aosh.mlcr.application:overview.cardDelivery.otherAddress',
      defaultMessage: 'Heimilisfang: {value}',
      description: 'Address: {value}',
    },
    recipient: {
      id: 'aosh.mlcr.application:overview.cardDelivery.recipient',
      defaultMessage: 'Viðtakandi: {value}',
      description: 'Recipient: {value}',
    },
  }),
}
