import {
  buildMultiField,
  buildOverviewField,
  buildSection,
  buildSubmitField,
} from '@island.is/application/core'
import { DefaultEvents } from '@island.is/application/types'
import { overview } from '../../lib/messages'
import {
  getApplicantOverviewItems,
  getCardDeliveryOverviewItems,
} from '../../utils'

export const overviewSection = buildSection({
  id: 'overviewSection',
  title: overview.general.sectionTitle,
  children: [
    buildMultiField({
      id: 'overviewMultiField',
      title: overview.general.pageTitle,
      description: overview.general.description,
      children: [
        buildOverviewField({
          id: 'overview.applicant',
          backId: 'applicantInformation',
          items: getApplicantOverviewItems,
        }),
        buildOverviewField({
          id: 'overview.cardDelivery',
          backId: 'cardDeliveryMultiField',
          items: getCardDeliveryOverviewItems,
        }),
        buildSubmitField({
          id: 'submit',
          placement: 'footer',
          refetchApplicationAfterSubmit: true,
          actions: [
            {
              event: DefaultEvents.SUBMIT,
              name: overview.general.submit,
              type: 'primary',
            },
          ],
        }),
      ],
    }),
  ],
})
