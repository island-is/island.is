import { defineMessages } from 'react-intl'

export const medicalCertificate = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlr.application:medicalCertificate.general.sectionTitle',
      defaultMessage: 'Læknisvottorð',
      description: 'Medical certificate',
    },
    title: {
      id: 'aosh.mlr.application:medicalCertificate.general.title',
      defaultMessage: 'Læknisvottorð',
      description: 'Medical certificate',
    },
    description: {
      id:
        'aosh.mlr.application:medicalCertificate.general.description#markdown',
      defaultMessage:
        'Endurnýjun á réttindum krefst læknisvottorðs. Læknisvottorð má ekki vera eldra en 6 mánaða gamalt. Sjá nánar hér: [Vinnuvélaréttindi | Ísland.is](https://island.is/vinnuvelarettindi)',
      description:
        'Renewing rights requires a medical certificate. The medical certificate may not be older than 6 months. See more here: [Work machine rights | Ísland.is](https://island.is/en/work-machine-rights)',
    },
  }),
  labels: defineMessages({
    uploadHeader: {
      id: 'aosh.mlr.application:medicalCertificate.labels.uploadHeader',
      defaultMessage: 'Hlaða upp læknisvottorði',
      description: 'Upload a medical certificate',
    },
    uploadDescription: {
      id: 'aosh.mlr.application:medicalCertificate.labels.uploadDescription',
      defaultMessage:
        'Eingöngu er tekið við skjölum með endingunum: .pdf, .jpg, .jpeg, .png.',
      description:
        'Only documents with the following extensions are accepted: .pdf, .jpg, .jpeg, .png.',
    },
    uploadButtonLabel: {
      id: 'aosh.mlr.application:medicalCertificate.labels.uploadButtonLabel',
      defaultMessage: 'Hlaða inn vottorði',
      description: 'Upload certificate',
    },
  }),
  errors: defineMessages({
    required: {
      id: 'aosh.mlr.application:medicalCertificate.errors.required',
      defaultMessage: 'Hlaða þarf upp læknisvottorði',
      description: 'A medical certificate must be uploaded',
    },
    notFound: {
      id: 'aosh.mlr.application:medicalCertificate.errors.notFound',
      defaultMessage:
        'Ekki tókst að sækja læknisvottorðið. Vinsamlegast reyndu aftur.',
      description:
        'The medical certificate could not be retrieved. Please try again.',
    },
  }),
}
