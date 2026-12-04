import { defineMessages } from 'react-intl'

export const prerequisites = {
  general: defineMessages({
    tabTitle: {
      id: 'aosh.mlr.application:prerequisites.general.tabTitle',
      defaultMessage: 'Gagnaöflun',
      description: 'Data collection',
    },
    title: {
      id: 'aosh.mlr.application:prerequisites.general.title',
      defaultMessage: 'Gagnaöflun',
      description: 'Data collection',
    },
    subTitle: {
      id: 'aosh.mlr.application:prerequisites.general.subTitle',
      defaultMessage: 'Eftirfarandi gögn verða sótt rafrænt',
      description: 'The following data will be retrieved electronically',
    },
    checkboxLabel: {
      id: 'aosh.mlr.application:prerequisites.general.checkboxLabel',
      defaultMessage: 'Ég hef kynnt mér ofangreint varðandi gagnaöflun',
      description: 'I have read the above regarding data collection',
    },
    submitButton: {
      id: 'aosh.mlr.application:prerequisites.general.submitButton',
      defaultMessage: 'Staðfesta',
      description: 'Confirm',
    },
  }),
  nationalRegistry: defineMessages({
    title: {
      id: 'aosh.mlr.application:prerequisites.nationalRegistry.title',
      defaultMessage: 'Upplýsingar úr Þjóðskrá',
      description: 'Information from Registers Iceland',
    },
    subTitle: {
      id: 'aosh.mlr.application:prerequisites.nationalRegistry.subTitle',
      defaultMessage:
        'Til þess að auðvelda fyrir sækjum við persónuupplýsingar úr Þjóðskrá til þess að fylla út umsóknina',
      description:
        'To make things easier, personal data is collected from Registers Iceland to fill in the application',
    },
  }),
  userProfile: defineMessages({
    title: {
      id: 'aosh.mlr.application:prerequisites.userProfile.title',
      defaultMessage: 'Netfang og símanúmer úr þínum stillingum',
      description: 'Email address and phone number from your profile settings',
    },
    subTitle: {
      id: 'aosh.mlr.application:prerequisites.userProfile.subTitle',
      defaultMessage:
        'Til þess að auðvelda umsóknarferlið er gott að hafa fyllt út netfang og símanúmer á mínum síðum',
      description:
        'To facilitate the application process, it is a good idea to have filled in your email address and phone number on My Pages',
    },
  }),
  machineLicenseRights: defineMessages({
    title: {
      id: 'aosh.mlr.application:prerequisites.machineLicenseRights.title',
      defaultMessage: 'Upplýsingar frá Vinnueftirlitinu',
      description:
        'Information from the Administration of Occupational Safety and Health',
    },
    subTitle: {
      id: 'aosh.mlr.application:prerequisites.machineLicenseRights.subTitle',
      defaultMessage: 'Sóttar eru upplýsingar um vinnuvélaréttindi.',
      description: 'Information about your work machine rights is retrieved.',
    },
  }),
  errors: defineMessages({
    noRightsTitle: {
      id: 'aosh.mlr.application:prerequisites.errors.noRightsTitle',
      defaultMessage: 'Engin vinnuvélaréttindi',
      description: 'No work machine rights',
    },
    noRights: {
      id: 'aosh.mlr.application:prerequisites.errors.noRights',
      defaultMessage:
        'Þú ert ekki með skráð vinnuvélaréttindi hjá Vinnueftirlitinu.',
      description:
        'You do not have any work machine rights registered with the Administration of Occupational Safety and Health.',
    },
    noRightsToRenewTitle: {
      id: 'aosh.mlr.application:prerequisites.errors.noRightsToRenewTitle',
      defaultMessage: 'Engin réttindi til endurnýjunar',
      description: 'No rights to renew',
    },
    noRightsToRenew: {
      id: 'aosh.mlr.application:prerequisites.errors.noRightsToRenew',
      defaultMessage:
        'Vinnuvélaréttindin þín eru ekki komin á endurnýjunartíma. Hægt er að endurnýja réttindi þegar sex mánuðir eða minna eru eftir af gildistíma.',
      description:
        'Your work machine rights are not yet due for renewal. Rights can be renewed when six months or less remain of their validity period.',
    },
  }),
}
