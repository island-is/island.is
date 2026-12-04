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
  actionCardSubmitted: {
    id: 'aosh.mlr.application:actionCardSubmitted',
    defaultMessage: 'Móttekin',
    description: 'Received',
  },
  actionCardApproved: {
    id: 'aosh.mlr.application:actionCardApproved',
    defaultMessage: 'Samþykkt',
    description: 'Approved',
  },
  actionCardRejected: {
    id: 'aosh.mlr.application:actionCardRejected',
    defaultMessage: 'Hafnað',
    description: 'Rejected',
  },
  pendingActionSubmittedDescription: {
    id: 'aosh.mlr.application:pendingActionSubmittedDescription',
    defaultMessage: 'Umsóknin er í vinnslu hjá Vinnueftirlitinu.',
    description:
      'The application is being processed by the Administration of Occupational Safety and Health.',
  },
})
