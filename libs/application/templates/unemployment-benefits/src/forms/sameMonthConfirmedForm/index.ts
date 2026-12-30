import { buildForm } from '@island.is/application/core'
import { buildFormConclusionSection } from '@island.is/application/ui-forms'
import { FormModes } from '@island.is/application/types'
import { DirectorateOfLabourLogo } from '@island.is/application/assets/institution-logos'
import { sameMonth } from '../../lib/messages'

export const SameMonthConfirmedForm = buildForm({
  id: 'SameMonthConfirmedForm',
  mode: FormModes.COMPLETED,
  logo: DirectorateOfLabourLogo,
  children: [
    buildFormConclusionSection({
      alertTitle: sameMonth.confirmed.alertTitle,
      alertMessage: sameMonth.confirmed.alertMessage,
      expandableDescription: sameMonth.confirmed.whatHappensNext,
    }),
  ],
})
