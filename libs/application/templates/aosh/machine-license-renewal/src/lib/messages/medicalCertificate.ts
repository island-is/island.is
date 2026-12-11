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
      id: 'aosh.mlr.application:medicalCertificate.general.description#markdown',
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
  newCertificate: defineMessages({
    description: {
      id: 'aosh.mlr.application:medicalCertificate.newCertificate.description#markdown',
      defaultMessage:
        'Vinnueftirlitið getur ekki tekið við læknisvottorðinu sem fylgdi umsókninni. Vinsamlegast hlaðið upp nýju læknisvottorði sem er ekki eldra en 6 mánaða. Sjá nánar hér: [Vinnuvélaréttindi | Ísland.is](https://island.is/vinnuvelarettindi)',
      description:
        'The Administration of Occupational Safety and Health cannot accept the medical certificate submitted with the application. Please upload a new medical certificate that is no more than 6 months old. See more here: [Work machine rights | Ísland.is](https://island.is/en/work-machine-rights)',
    },
    submitButton: {
      id: 'aosh.mlr.application:medicalCertificate.newCertificate.submitButton',
      defaultMessage: 'Senda inn umsókn',
      description: 'Submit application',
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
    notAccepted: {
      id: 'aosh.mlr.application:medicalCertificate.errors.notAccepted',
      defaultMessage:
        'Vinnueftirlitið gat ekki tekið við læknisvottorðinu. Umsóknin gæti þegar hafa verið afgreidd. Vinsamlegast hafðu samband við Vinnueftirlitið.',
      description:
        'The Administration of Occupational Safety and Health could not accept the medical certificate. The application may already have been processed. Please contact the Administration of Occupational Safety and Health.',
    },
  }),
}
