import {
  buildCheckboxField,
  buildMultiField,
  buildOverviewField,
  buildSection,
  buildSubmitField,
  YES,
} from '@island.is/application/core'
import { DefaultEvents } from '@island.is/application/types'
import {
  childMessages,
  otherInformationMessages,
  overviewMessages,
} from '../../lib/messages'
import { getApplicationAnswers } from '../../utils/getApplicationAnswers'
import { childItems, otherInformationItems } from '../../utils/overviewItems'

export const overviewSection = buildSection({
  id: 'overviewSection',
  title: overviewMessages.sectionTitle,
  children: [
    buildMultiField({
      id: 'overviewSection',
      title: overviewMessages.sectionTitle,
      description: overviewMessages.description,
      children: [
        buildOverviewField({
          id: 'overview.child',
          title: childMessages.sectionTitle,
          backId: 'child',
          items: childItems,
        }),
        buildOverviewField({
          id: 'overview.otherInformation',
          title: otherInformationMessages.sectionTitle,
          backId: 'otherInformation',
          items: otherInformationItems,
          condition: (answers) =>
            getApplicationAnswers(answers).waitingListConsent === YES,
        }),
        buildCheckboxField({
          id: 'confirmCorrectInfo',
          marginTop: 3,
          required: true,
          options: [
            {
              value: YES,
              label: overviewMessages.confirmCorrectInfo,
            },
          ],
        }),
        buildSubmitField({
          id: 'submit',
          title: overviewMessages.submitButton,
          refetchApplicationAfterSubmit: true,
          actions: [
            {
              event: DefaultEvents.SUBMIT,
              name: overviewMessages.submitButton,
              type: 'primary',
            },
          ],
        }),
      ],
    }),
  ],
})
