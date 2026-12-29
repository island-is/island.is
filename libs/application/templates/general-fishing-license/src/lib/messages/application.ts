import { defineMessages } from 'react-intl'

export const application = {
  general: defineMessages({
    name: {
      id: 'gfl.application:general.name',
      defaultMessage: 'Veiðileyfi',
      description: 'General fishing license',
    },
    institutionName: {
      id: 'gfl.application:general.institutionName',
      defaultMessage: 'Stofnun atvinnuveganna',
      description: 'Institution name',
    },
  }),
  labels: defineMessages({
    actionCardPayment: {
      id: 'gfl.application:application.labels.actionCardPayment',
      defaultMessage: 'Greiðslu vantar',
      description:
        'Description of application state/status when payment is pending',
    },
  }),
}
