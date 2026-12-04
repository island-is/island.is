import {
  buildForm,
  buildMultiField,
  buildDescriptionField,
} from '@island.is/application/core'
import { Form, FormModes } from '@island.is/application/types'
import { DistrictCommissionersLogo } from '@island.is/application/assets/institution-logos'
import { m } from '../lib/messages'

export const Done: Form = buildForm({
  id: 'DrivingLicenseRenewal65Done',
  logo: DistrictCommissionersLogo,
  mode: FormModes.COMPLETED,
  children: [
    buildMultiField({
      id: 'done',
      title: m.doneTitle,
      children: [
        buildDescriptionField({
          id: 'doneDescription',
          description: m.doneDescription,
        }),
      ],
    }),
  ],
})
