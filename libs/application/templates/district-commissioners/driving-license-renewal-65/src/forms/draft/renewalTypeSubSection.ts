import {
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
import { getCurrentRights } from '../../lib/eligibility'

const rightsOrDash = (codes: string[]) =>
  codes.length ? codes.join(', ') : '–'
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
      // One explanation above the choice, so the radio buttons stay small and
      // side by side. The options name the rights renewed; the text says
      // which one needs a certificate.
      description: m.renewalTypeChooseRights,
      children: [
        // The current categories from the license registry (currentLicense),
        // so the applicant sees what each option keeps.
        buildAlertMessageField({
          id: 'renewalTypeCurrentRights',
          alertType: 'default',
          title: m.renewalTypeCurrentRights,
          message: ({ externalData }) => {
            const { general, extended } = getCurrentRights(externalData)
            return {
              ...m.renewalTypeCurrentRightsList,
              values: {
                general: rightsOrDash(general),
                extended: rightsOrDash(extended),
              },
            }
          },
          marginTop: 0,
          marginBottom: 4,
        }),
        buildRadioField({
          id: 'renewalType',
          title: m.renewalTypeQuestion,
          titleVariant: 'h4',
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
        buildDescriptionField({
          id: 'renewalTypeCertificateDescription',
          description: m.healthDescriptionExtendedRights,
          // Sets the certificate part apart from the choice above it.
          space: 6,
          marginBottom: 1,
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
