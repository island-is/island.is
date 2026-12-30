import { defineMessages } from 'react-intl'

export const overview = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlr.application:overview.general.sectionTitle',
      defaultMessage: 'Yfirlit',
      description: 'Overview',
    },
    title: {
      id: 'aosh.mlr.application:overview.general.title',
      defaultMessage: 'Yfirlit skráningar',
      description: 'Registration overview',
    },
    description: {
      id: 'aosh.mlr.application:overview.general.description',
      defaultMessage:
        'Vinsamlegast farðu vel yfir allar upplýsingar hér að neðan áður en skráningin er send.',
      description:
        'Please review all information below carefully before submitting your registration.',
    },
  }),
  labels: defineMessages({
    applicant: {
      id: 'aosh.mlr.application:overview.labels.applicant',
      defaultMessage: 'Umsækjandi',
      description: 'Applicant',
    },
    name: {
      id: 'aosh.mlr.application:overview.labels.name',
      defaultMessage: 'Nafn: {value}',
      description: 'Name: {value}',
    },
    nationalId: {
      id: 'aosh.mlr.application:overview.labels.nationalId',
      defaultMessage: 'Kennitala: {value}',
      description: 'National ID: {value}',
    },
    legalDomicile: {
      id: 'aosh.mlr.application:overview.labels.legalDomicile',
      defaultMessage: 'Lögheimili: {value}',
      description: 'Legal domicile: {value}',
    },
    email: {
      id: 'aosh.mlr.application:overview.labels.email',
      defaultMessage: 'Netfang: {value}',
      description: 'Email: {value}',
    },
    phoneNumber: {
      id: 'aosh.mlr.application:overview.labels.phoneNumber',
      defaultMessage: 'Símanúmer: {value}',
      description: 'Phone number: {value}',
    },
    rights: {
      id: 'aosh.mlr.application:overview.labels.rights',
      defaultMessage: 'Vinnuvélaréttindi sem verið er að endurnýja',
      description: 'Work machine rights being renewed',
    },
    licenseNumber: {
      id: 'aosh.mlr.application:overview.labels.licenseNumber',
      defaultMessage: 'Skírteinisnúmer: {value}',
      description: 'License number: {value}',
    },
    medicalCertificate: {
      id: 'aosh.mlr.application:overview.labels.medicalCertificate',
      defaultMessage: 'Læknisvottorð',
      description: 'Medical certificate',
    },
    plasticCard: {
      id: 'aosh.mlr.application:overview.labels.plasticCard',
      defaultMessage: 'Á að senda þér skírteinið sem plastkort?',
      description: 'Should the license be sent to you as a plastic card?',
    },
    deliveryMethod: {
      id: 'aosh.mlr.application:overview.labels.deliveryMethod',
      defaultMessage: 'Afhendingarmáti',
      description: 'Delivery method',
    },
    address: {
      id: 'aosh.mlr.application:overview.labels.address',
      defaultMessage: 'Heimilisfang: {value}',
      description: 'Address: {value}',
    },
    recipient: {
      id: 'aosh.mlr.application:overview.labels.recipient',
      defaultMessage: 'Viðtakandi: {value}',
      description: 'Recipient: {value}',
    },
    agreement: {
      id: 'aosh.mlr.application:overview.labels.agreement#markdown',
      defaultMessage:
        'Ég hef kynnt mér [greiðslu- og viðskiptaskilmála](https://island.is/s/vinnueftirlitid/gjaldskra) Vinnueftirlitsins',
      description:
        'I have read the [payment and business terms](https://island.is/en/o/aosh/aosh-tariff) of the Administration of Occupational Safety and Health',
    },
  }),
}
