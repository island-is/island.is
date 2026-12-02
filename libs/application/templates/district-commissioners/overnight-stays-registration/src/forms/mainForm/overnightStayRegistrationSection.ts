import {
  buildCheckboxField,
  buildCustomField,
  buildDescriptionField,
  buildMultiField,
  buildSection,
  buildSubSection,
  buildTextField,
} from '@island.is/application/core'
import { FormValue } from '@island.is/application/types'
import { applicationMessages as m } from '../../lib/messages'
import { getClearedPricing, hasNoOvernightStays } from '../../utils'

const hasOvernightStays = (answers: FormValue) => !hasNoOvernightStays(answers)

const propertySummary = (id: string) =>
  buildCustomField({
    id,
    component: 'PropertySummary',
    doesNotRequireAnswer: true,
  })

export const overnightStayRegistrationSection = buildSection({
  id: 'overnightStayRegistration',
  title: m.overnightStaySectionTitle,
  children: [
    buildSubSection({
      id: 'periodSubSection',
      title: m.periodSubsectionTitle,
      children: [
        buildMultiField({
          id: 'periodFields',
          title: m.overnightStaySectionTitle,
          children: [
            propertySummary('periodPropertySummary'),
            buildCheckboxField({
              id: 'noOvernightStays',
              large: false,
              backgroundColor: 'white',
              marginBottom: 3,
              // The Verð screen registers its amount inputs as soon as it is
              // shown, so blank amounts would stay in the form state and fail
              // validation on submit even though the screen is now skipped.
              // Stored amounts are cleared too, so they do not prefill Verð
              // if the box is unticked again.
              setOnChange: async (optionValue, application) =>
                Array.isArray(optionValue) && optionValue.includes('true')
                  ? [
                      {
                        key: 'pricing',
                        value: getClearedPricing(application.answers),
                      },
                    ]
                  : [],
              options: [
                {
                  value: 'true',
                  label: m.noOvernightStaysLabel,
                },
              ],
            }),
            // Saves the amounts cleared by the checkbox's `setOnChange`.
            buildCustomField({
              id: 'pricing',
              component: 'PersistAnswer',
              doesNotRequireAnswer: true,
            }),
            buildCustomField({
              id: 'visits',
              component: 'OvernightStayCalendar',
              childInputIds: ['visits'],
              condition: hasOvernightStays,
            }),
          ],
        }),
      ],
    }),
    buildSubSection({
      id: 'priceSubSection',
      title: m.priceSubsectionTitle,
      condition: hasOvernightStays,
      children: [
        buildMultiField({
          id: 'priceFields',
          title: m.overnightStaySectionTitle,
          children: [
            propertySummary('pricePropertySummary'),
            buildCustomField({
              id: 'pricing',
              component: 'Pricing',
              childInputIds: [
                'pricing.method',
                'pricing.monthlyAmounts',
                'pricing.perVisitAmounts',
              ],
              doesNotRequireAnswer: true,
            }),
          ],
        }),
      ],
    }),
    buildSubSection({
      id: 'commentsSubSection',
      title: m.commentsTitle,
      children: [
        buildMultiField({
          id: 'commentsFields',
          title: m.overnightStaySectionTitle,
          children: [
            propertySummary('commentsPropertySummary'),
            buildDescriptionField({
              id: 'commentsDescription',
              title: m.commentsTitle,
              titleVariant: 'h4',
              description: m.commentsDescription,
            }),
            buildTextField({
              id: 'comments',
              title: m.commentsInputTitle,
              variant: 'textarea',
              rows: 6,
              required: false,
            }),
          ],
        }),
      ],
    }),
  ],
})
