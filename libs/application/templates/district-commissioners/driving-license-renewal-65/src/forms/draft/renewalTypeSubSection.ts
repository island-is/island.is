import {
  buildMultiField,
  buildRadioField,
  buildSubSection,
} from '@island.is/application/core'
import { m } from '../../lib/messages'
import { RenewalType } from '../../lib/constants'
import { mustRenewWithHealthCertificate } from '../../lib/health'

// Chooses the application flow: renew without a health certificate (general
// rights only, health questions instead) or with one (keeps extended rights).
// Skipped from 75: those applicants always renew with a certificate.
export const renewalTypeSubSection = buildSubSection({
  id: 'renewalTypeStep',
  title: m.renewalTypeTitle,
  condition: (answers, externalData) =>
    !mustRenewWithHealthCertificate(answers, externalData),
  children: [
    buildMultiField({
      id: 'renewalTypeMultiField',
      title: m.renewalTypeTitle,
      description: m.renewalTypeDescription,
      children: [
        buildRadioField({
          id: 'renewalType',
          title: '',
          largeButtons: true,
          required: true,
          options: [
            {
              value: RenewalType.WITHOUT_HEALTH_CERTIFICATE,
              label: m.renewalTypeWithoutCertificate,
              subLabel: m.renewalTypeWithoutCertificateSubLabel,
            },
            {
              value: RenewalType.WITH_HEALTH_CERTIFICATE,
              label: m.renewalTypeWithCertificate,
              subLabel: m.renewalTypeWithCertificateSubLabel,
            },
          ],
        }),
      ],
    }),
  ],
})
