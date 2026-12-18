import { buildForm } from '@island.is/application/core'
import { Form, FormModes } from '@island.is/application/types'
import { buildFormConclusionSection } from '@island.is/application/ui-forms'
import { DistrictCommissionersLogo } from '@island.is/application/assets/institution-logos'
import { needsHealthCertificate } from '../lib/health'
import { m } from '../lib/messages'

export const Done: Form = buildForm({
  id: 'DrivingLicenseRenewal65Done',
  logo: DistrictCommissionersLogo,
  mode: FormModes.COMPLETED,
  children: [
    buildFormConclusionSection({
      multiFieldTitle: m.doneTitle,
      alertTitle: m.doneTitle,
      alertMessage: m.doneAlertMessage,
      expandableHeader: m.doneNextStepsTitle,
      expandableIntro: ({ answers, externalData }) =>
        needsHealthCertificate(answers, externalData)
          ? m.doneNextStepsHealthCertificate
          : '',
      expandableDescription: m.doneNextStepsDescription,
    }),
  ],
})
