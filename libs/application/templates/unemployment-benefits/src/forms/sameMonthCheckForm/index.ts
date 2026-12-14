import {
  buildDescriptionField,
  buildForm,
  buildImageField,
  buildMultiField,
  buildSection,
  buildSubmitField,
} from '@island.is/application/core'
import { DefaultEvents, FormModes } from '@island.is/application/types'
import { DirectorateOfLabourLogo } from '@island.is/application/assets/institution-logos'
import { PersonsOnComputers } from '@island.is/application/assets/graphics'
import { sameMonth } from '../../lib/messages'

export const SameMonthCheckForm = buildForm({
  id: 'SameMonthCheckForm',
  mode: FormModes.DRAFT,
  renderLastScreenButton: true,
  logo: DirectorateOfLabourLogo,
  children: [
    buildSection({
      id: 'sameMonthCheckSection',
      tabTitle: sameMonth.check.tabTitle,
      children: [
        buildMultiField({
          id: 'sameMonthCheck',
          title: sameMonth.check.title,
          children: [
            buildDescriptionField({
              id: 'sameMonthCheckDescription',
              description: sameMonth.check.description,
            }),
            buildImageField({
              id: 'sameMonthCheckImage',
              image: PersonsOnComputers,
              doesNotRequireAnswer: true,
              marginTop: 6,
            }),
            buildSubmitField({
              id: 'sameMonthCheckSubmit',
              placement: 'footer',
              refetchApplicationAfterSubmit: true,
              actions: [
                {
                  event: DefaultEvents.ABORT,
                  name: sameMonth.check.cancelButton,
                  type: 'subtle',
                },
                {
                  event: DefaultEvents.SUBMIT,
                  name: sameMonth.check.confirmButton,
                  type: 'primary',
                },
              ],
            }),
          ],
        }),
      ],
    }),
  ],
})
