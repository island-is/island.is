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

// Under 75 with extended rights: renew general rights only, or keep extended
// rights with a certificate (see lib/health.ts).
export const renewalTypeSubSection = buildSubSection({
  id: 'renewalTypeStep',
  title: m.renewalTypeTitle,
  condition: choosesRenewalType,
  children: [
    buildMultiField({
      id: 'renewalTypeMultiField',
      title: m.renewalTypeTitle,
      description: m.renewalTypeIntro,
      children: [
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
        buildCustomField({
          id: 'renewalTypeClearUnneededHealthCertificate',
          title: '',
          component: 'ClearUnneededHealthCertificate',
          doesNotRequireAnswer: true,
        }),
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
