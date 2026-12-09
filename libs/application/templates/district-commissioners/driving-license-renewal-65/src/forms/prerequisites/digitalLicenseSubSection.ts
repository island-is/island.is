import {
  buildAlertMessageField,
  buildMultiField,
  buildSubSection,
} from '@island.is/application/core'
import { m } from '../../lib/messages'

// Copied from the driving-license template (sectionDigitalLicense).
export const digitalLicenseSubSection = buildSubSection({
  id: 'digitalLicense',
  title: m.digitalLicenseSubSectionTitle,
  children: [
    buildMultiField({
      id: 'digitalLicenseInfo',
      title: m.digitalLicenseSubSectionTitle,
      children: [
        buildAlertMessageField({
          id: 'digitalLicenseAlert',
          title: m.digitalLicenseAlertTitle,
          message: m.digitalLicenseAlertMessage,
          alertType: 'info',
        }),
      ],
    }),
  ],
})
