import {
  buildAlertMessageField,
  buildMultiField,
  buildSubSection,
} from '@island.is/application/core'
import { m } from '../../lib/messages'

// Copied from the driving-license template (sectionDigitalLicense). An
// informational screen: the licence is issued digitally first (in the
// Ísland.is app once processing completes), and the plastic card is posted to
// the applicant's legal domicile afterwards. Nothing is persisted.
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
