import { defineMessages } from 'react-intl'

export const application = defineMessages({
  name: {
    id: 'aosh.mlr.application:name',
    defaultMessage: 'Endurnýjun vinnuvélaskírteinis',
    description: 'Renewal of a work machine license',
  },
  institutionName: {
    id: 'aosh.mlr.application:institution',
    defaultMessage: 'Vinnueftirlitið',
    description: 'Administration of Occupational Safety and Health',
  },
  pruneReason: {
    id: 'aosh.mlr.application:pruneReason',
    defaultMessage: 'Bíður eftir nýju læknisvottorði',
    description: 'Waiting for a new medical certificate',
  },
  actionCardSubmitted: {
    id: 'aosh.mlr.application:actionCardSubmitted',
    defaultMessage: 'Móttekin',
    description: 'Received',
  },
  pendingActionSubmittedDescription: {
    id: 'aosh.mlr.application:pendingActionSubmittedDescription',
    defaultMessage: 'Umsóknin er í vinnslu hjá Vinnueftirlitinu.',
    description:
      'The application is being processed by the Administration of Occupational Safety and Health.',
  },
  pendingActionMedicalCertificateRequiredTitle: {
    id: 'aosh.mlr.application:pendingActionMedicalCertificateRequiredTitle',
    defaultMessage: 'Nýtt læknisvottorð vantar',
    description: 'New medical certificate required',
  },
  pendingActionMedicalCertificateRequiredDescription: {
    id: 'aosh.mlr.application:pendingActionMedicalCertificateRequiredDescription',
    defaultMessage:
      'Vinnueftirlitið getur ekki tekið við læknisvottorðinu sem fylgdi umsókninni. Vinsamlegast hlaðið upp nýju læknisvottorði sem er ekki eldra en sex mánaða og sendið það inn.',
    description:
      'The Administration of Occupational Safety and Health cannot accept the medical certificate submitted with the application. Please upload a new medical certificate that is no more than six months old and submit it.',
  },
  historyLogMedicalCertificateRequested: {
    id: 'aosh.mlr.application:historyLogMedicalCertificateRequested',
    defaultMessage: 'Vinnueftirlitið óskaði eftir nýju læknisvottorði',
    description:
      'The Administration of Occupational Safety and Health requested a new medical certificate',
  },
  historyLogNewMedicalCertificateSent: {
    id: 'aosh.mlr.application:historyLogNewMedicalCertificateSent',
    defaultMessage: 'Nýtt læknisvottorð sent',
    description: 'New medical certificate sent',
  },
})
