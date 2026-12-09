import {
  buildActionCardListField,
  buildAlertMessageField,
  buildCustomField,
  buildDescriptionField,
  buildMultiField,
  buildRadioField,
  buildSubSection,
} from '@island.is/application/core'
import { m } from '../../lib/messages'
import { healthCertificateUpload } from './healthCertificateUpload'
import { RenewalType } from '../../lib/constants'
import { getCurrentCategories } from '../../lib/eligibility'

import {
  choosesRenewalType,
  renewalScreenAsksForHealthCertificate,
  usesDeclarationCertificateForRenewal,
} from '../../lib/health'

// Chooses the application flow, after the health declaration: renew without a
// health certificate (general rights only) or with one (keeps extended rights).
// Shown only under 75 to applicants with extended rights: from 75 they always
// renew with a certificate, and without extended rights there is nothing a
// certificate would keep. Choosing "with" brings up the certificate upload on
// this screen, as a "yes" does on the health declaration screen, unless the
// declaration already asked for one: that certificate is used for both.
export const renewalTypeSubSection = buildSubSection({
  id: 'renewalTypeStep',
  title: m.renewalTypeTitle,
  condition: choosesRenewalType,
  children: [
    buildMultiField({
      id: 'renewalTypeMultiField',
      title: m.renewalTypeTitle,
      // A short, general description; what each option means sits under the
      // question, next to the choice it explains.
      description: m.renewalTypeIntro,
      children: [
        // The current categories from the license registry (currentLicense),
        // one card each, so the applicant sees what each option keeps.
        buildDescriptionField({
          id: 'renewalTypeCurrentRights',
          title: m.renewalTypeCurrentRights,
          titleVariant: 'h4',
        }),
        buildActionCardListField({
          id: 'renewalTypeCurrentCategories',
          marginTop: 2,
          marginBottom: 4,
          items: ({ externalData }) =>
            getCurrentCategories(externalData).map(
              ({ code, name, isExtended }) => ({
                // The code as the heading and RLS's name for the category as
                // the card's text under it; without a name, the code alone.
                heading: code,
                headingVariant: 'h4',
                text: name,
                tag: {
                  label: isExtended
                    ? m.renewalTypeExtendedRightsTag
                    : m.renewalTypeGeneralRightsTag,
                  variant: isExtended ? 'purple' : 'blue',
                  outlined: true,
                },
              }),
            ),
        }),
        buildRadioField({
          id: 'renewalType',
          title: m.renewalTypeQuestion,
          titleVariant: 'h4',
          // The options name the rights renewed; this says which one needs a
          // certificate.
          description: m.renewalTypeChooseRights,
          width: 'half',
          largeButtons: true,
          required: true,
          options: [
            {
              value: RenewalType.WITHOUT_HEALTH_CERTIFICATE,
              label: m.renewalTypeGeneralRights,
            },
            {
              value: RenewalType.WITH_HEALTH_CERTIFICATE,
              label: m.renewalTypeGeneralAndExtendedRights,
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
        // A heading and short text, as above the choice, set a little
        // further apart from the radio buttons.
        buildDescriptionField({
          id: 'renewalTypeCertificateDescription',
          title: m.healthTitle,
          titleVariant: 'h4',
          description: m.healthDescriptionExtendedRights,
          space: 6,
          marginBottom: 2,
          condition: renewalScreenAsksForHealthCertificate,
        }),
        healthCertificateUpload(renewalScreenAsksForHealthCertificate),
        buildAlertMessageField({
          id: 'renewalTypeCertificateFromDeclaration',
          message: m.healthDescriptionFromDeclaration,
          alertType: 'info',
          marginTop: 4,
          marginBottom: 0,
          condition: usesDeclarationCertificateForRenewal,
        }),
      ],
    }),
  ],
})
