import { buildForm } from '@island.is/application/core'
import { buildFormConclusionSection } from '@island.is/application/ui-forms'
import { FormModes } from '@island.is/application/types'
import { DirectorateOfLabourLogo } from '@island.is/application/assets/institution-logos'
import { sameMonth } from '../../lib/messages'

export const SameMonthCancelledForm = buildForm({
  id: 'SameMonthCancelledForm',
  mode: FormModes.REJECTED,
  logo: DirectorateOfLabourLogo,
  children: [
    buildFormConclusionSection({
      sectionTitle: sameMonth.cancelled.tabTitle,
      tabTitle: sameMonth.cancelled.tabTitle,
      multiFieldTitle: sameMonth.cancelled.title,
      alertType: 'info',
      alertTitle: sameMonth.cancelled.alertTitle,
      alertMessage: sameMonth.cancelled.alertMessage,
      accordion: false,
      bottomButtonMessage: sameMonth.cancelled.bottomButtonMessage,
    }),
  ],
})
