import { buildForm } from '@island.is/application/core'
import { FormModes } from '@island.is/application/types'
import { AoshLogo } from '@island.is/application/assets/institution-logos'
import { buildFormConclusionSection } from '@island.is/application/ui-forms'
import { conclusion } from '../../lib/messages'

export const rejectedForm = buildForm({
  id: 'rejectedForm',
  logo: AoshLogo,
  mode: FormModes.REJECTED,
  children: [
    buildFormConclusionSection({
      multiFieldTitle: conclusion.rejected.title,
      alertTitle: conclusion.rejected.alertTitle,
      alertMessage: undefined,
      alertType: 'error',
      accordion: false,
    }),
  ],
})
