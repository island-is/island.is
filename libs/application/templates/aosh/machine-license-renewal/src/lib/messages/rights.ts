import { defineMessages } from 'react-intl'

export const rights = {
  general: defineMessages({
    sectionTitle: {
      id: 'aosh.mlr.application:rights.general.sectionTitle',
      defaultMessage: 'Þín réttindi',
      description: 'Your rights',
    },
    title: {
      id: 'aosh.mlr.application:rights.general.title',
      defaultMessage: 'Vinnuvélaréttindi',
      description: 'Work machine rights',
    },
    description: {
      id: 'aosh.mlr.application:rights.general.description#markdown',
      defaultMessage:
        'Hægt er að endurnýja vinnuvélaréttindi þegar sex mánuðir eða minna eru eftir af gildistíma. Sjá nánari [reglur um endurnýjun vinnuvélaréttinda](https://island.is/endurnyja-vinnuvelarettindi).',
      description:
        'Work machine rights can be renewed when six months or less remain of their validity period. See the [rules on renewing work machine rights](https://island.is/en/renewal-of-machinery-rights) for more information.',
    },
  }),
  labels: defineMessages({
    licenseNumber: {
      id: 'aosh.mlr.application:rights.labels.licenseNumber',
      defaultMessage: 'Númer skírteinis: {licenseNumber}',
      description: 'License number: {licenseNumber}',
    },
    renewableRightsTitle: {
      id: 'aosh.mlr.application:rights.labels.renewableRightsTitle',
      defaultMessage: 'Réttindi sem verða endurnýjuð',
      description: 'Rights that will be renewed',
    },
    otherRightsTitle: {
      id: 'aosh.mlr.application:rights.labels.otherRightsTitle',
      defaultMessage: 'Önnur réttindi í gildi',
      description: 'Other valid rights',
    },
    right: {
      id: 'aosh.mlr.application:rights.labels.right',
      defaultMessage: 'Vinnuvélaréttindi',
      description: 'Work machine rights',
    },
    validTo: {
      id: 'aosh.mlr.application:rights.labels.validTo',
      defaultMessage: 'Gildir til',
      description: 'Valid until',
    },
  }),
}
