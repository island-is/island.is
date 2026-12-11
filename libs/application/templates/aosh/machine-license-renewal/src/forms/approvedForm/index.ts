import { buildForm } from '@island.is/application/core'
import { FormModes } from '@island.is/application/types'
import { AoshLogo } from '@island.is/application/assets/institution-logos'
import { buildFormConclusionSection } from '@island.is/application/ui-forms'
import { conclusion } from '../../lib/messages'

export const approvedForm = buildForm({
  id: 'approvedForm',
  logo: AoshLogo,
  mode: FormModes.APPROVED,
  children: [
    buildFormConclusionSection({
      multiFieldTitle: conclusion.approved.title,
      alertTitle: conclusion.approved.alertTitle,
      alertMessage: undefined,
      accordion: false,
    }),
  ],
})
