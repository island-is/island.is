import {
  buildCustomField,
  buildDescriptionField,
  buildMultiField,
  buildRadioField,
  buildSubSection,
} from '@island.is/application/core'
import { m } from '../../lib/messages'
import { healthCertificateUpload } from './healthCertificateUpload'
import { RenewalType } from '../../lib/constants'
import {
  choosesRenewalType,
  isRenewingWithHealthCertificate,
} from '../../lib/health'

// Chooses the application flow, after the health declaration: renew without a
// health certificate (general rights only) or with one (keeps extended rights).
// Shown only under 75 to applicants with extended rights: from 75 they always
// renew with a certificate, and without extended rights there is nothing a
// certificate would keep. Choosing "with" brings up the certificate upload on
// this screen, as a "yes" does on the health declaration screen.
export const renewalTypeSubSection = buildSubSection({
  id: 'renewalTypeStep',
  title: m.renewalTypeTitle,
  condition: choosesRenewalType,
  children: [
    buildMultiField({
      id: 'renewalTypeMultiField',
      title: m.renewalTypeTitle,
      // One explanation of both options above the choice, so the radio
      // buttons stay small and side by side.
      description: m.renewalTypeExplanation,
      children: [
        buildRadioField({
          id: 'renewalType',
          title: '',
          width: 'half',
          largeButtons: true,
          required: true,
          options: [
            {
              value: RenewalType.WITHOUT_HEALTH_CERTIFICATE,
              label: m.renewalTypeWithoutCertificate,
              subLabel: m.renewalTypeWithoutCertificateRights,
            },
            {
              value: RenewalType.WITH_HEALTH_CERTIFICATE,
              label: m.renewalTypeWithCertificate,
              subLabel: m.renewalTypeWithCertificateRights,
            },
          ],
        }),
        // Switching to "without" drops an empty or no longer needed upload,
        // so the screen does not get stuck and an abandoned file is not sent.
        buildCustomField({
          id: 'renewalTypeClearUnneededHealthCertificate',
          title: '',
          component: 'ClearUnneededHealthCertificate',
          doesNotRequireAnswer: true,
        }),
        buildDescriptionField({
          id: 'renewalTypeCertificateDescription',
          description: m.healthDescriptionChosen,
          // Sets the certificate part apart from the choice above it.
          space: 6,
          marginBottom: 1,
          condition: isRenewingWithHealthCertificate,
        }),
        healthCertificateUpload(isRenewingWithHealthCertificate),
      ],
    }),
  ],
})
