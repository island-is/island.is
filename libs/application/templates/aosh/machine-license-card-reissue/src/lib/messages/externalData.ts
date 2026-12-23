import { defineMessages } from 'react-intl'

export const externalData = {
  dataProvider: defineMessages({
    pageTitle: {
      id: 'aosh.mlcr.application:externalData.dataProvider.pageTitle',
      defaultMessage: 'Gagnaöflun',
      description: 'Data collection',
    },
    subTitle: {
      id: 'aosh.mlcr.application:externalData.dataProvider.subTitle',
      defaultMessage: 'Eftirfarandi gögn verða sótt rafrænt',
      description: 'The following data will be retrieved electronically',
    },
    checkboxLabel: {
      id: 'aosh.mlcr.application:externalData.dataProvider.checkboxLabel',
      defaultMessage: 'Ég hef kynnt mér ofangreint varðandi gagnaöflun',
      description: 'I have read the above regarding data collection',
    },
    submitButton: {
      id: 'aosh.mlcr.application:externalData.dataProvider.submitButton',
      defaultMessage: 'Staðfesta',
      description: 'Confirm',
    },
  }),
  nationalRegistry: defineMessages({
    title: {
      id: 'aosh.mlcr.application:externalData.nationalRegistry.title',
      defaultMessage: 'Upplýsingar úr Þjóðskrá',
      description: 'Information from Registers Iceland',
    },
    subTitle: {
      id: 'aosh.mlcr.application:externalData.nationalRegistry.subTitle',
      defaultMessage:
        'Til þess að auðvelda fyrir sækjum við persónuupplýsingar úr Þjóðskrá til þess að fylla út umsóknina',
      description:
        'To make things easier, personal data is collected from Registers Iceland to fill in the application',
    },
  }),
  userProfile: defineMessages({
    title: {
      id: 'aosh.mlcr.application:externalData.userProfile.title',
      defaultMessage: 'Netfang og símanúmer úr þínum stillingum',
      description: 'Email address and phone number from your profile settings',
    },
    subTitle: {
      id: 'aosh.mlcr.application:externalData.userProfile.subTitle',
      defaultMessage:
        'Til þess að auðvelda umsóknarferlið er gott að hafa fyllt út netfang og símanúmer á mínum síðum',
      description:
        'To facilitate the application process, it is a good idea to have filled in your email address and phone number on My Pages',
    },
  }),
  ver: defineMessages({
    title: {
      id: 'aosh.mlcr.application:externalData.ver.title',
      defaultMessage: 'Upplýsingar frá Vinnueftirlitinu',
      description:
        'Information from the Administration of Occupational Safety and Health',
    },
    subTitle: {
      id: 'aosh.mlcr.application:externalData.ver.subTitle',
      defaultMessage: 'Sóttar eru upplýsingar um vinnuvélaréttindi.',
      description: 'Information about your work machine rights is retrieved.',
    },
    cannotOrderCardTitle: {
      id: 'aosh.mlcr.application:externalData.ver.cannotOrderCardTitle',
      defaultMessage: 'Ekki er hægt að panta plastkort',
      description: 'A plastic card cannot be ordered',
    },
    cannotOrderCardSummary: {
      id: 'aosh.mlcr.application:externalData.ver.cannotOrderCardSummary',
      defaultMessage:
        'Samkvæmt skrám Vinnueftirlitsins átt þú ekki vinnuvélaréttindi sem hægt er að panta plastkort fyrir.',
      description:
        'According to the records of the Administration of Occupational Safety and Health, you have no work machine rights for which a plastic card can be ordered.',
    },
    dataError: {
      id: 'aosh.mlcr.application:externalData.ver.dataError',
      defaultMessage:
        'Ekki tókst að sækja upplýsingar frá Vinnueftirlitinu. Vinsamlegast reyndu aftur síðar.',
      description:
        'Information could not be retrieved from the Administration of Occupational Safety and Health. Please try again later.',
    },
    submitError: {
      id: 'aosh.mlcr.application:externalData.ver.submitError',
      defaultMessage:
        'Ekki tókst að senda umsóknina til Vinnueftirlitsins. Vinsamlegast reyndu aftur síðar.',
      description:
        'The application could not be sent to the Administration of Occupational Safety and Health. Please try again later.',
    },
    submitNotAccepted: {
      id: 'aosh.mlcr.application:externalData.ver.submitNotAccepted',
      defaultMessage:
        'Vinnueftirlitið gat ekki tekið við umsókninni. Vinsamlegast hafðu samband við Vinnueftirlitið.',
      description:
        'The Administration of Occupational Safety and Health could not accept the application. Please contact the Administration of Occupational Safety and Health.',
    },
  }),
}
