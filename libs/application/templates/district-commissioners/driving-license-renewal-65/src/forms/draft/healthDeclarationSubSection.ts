import {
  buildAlertMessageField,
  buildCustomField,
  buildDescriptionField,
  buildFileUploadField,
  buildMultiField,
  buildSubSection,
  getValueViaPath,
} from '@island.is/application/core'
import { m } from '../../lib/messages'
import {
  declarationRequiresHealthCertificate,
  healthDeclarationQuestions,
  isRenewingWithoutHealthCertificate,
} from '../../lib/health'

// The driving-license template's health declaration (the questions in
// subSectionHealthDeclaration), shown when the applicant renews without a
// health certificate. As there, a "yes" answer (or a vision remark on the
// license) brings up a certificate upload on the same screen.
export const healthDeclarationSubSection = buildSubSection({
  id: 'healthDeclarationStep',
  title: m.healthDeclarationStepTitle,
  condition: isRenewingWithoutHealthCertificate,
  children: [
    buildMultiField({
      id: 'healthDeclarationMultiField',
      title: m.healthDeclarationStepTitle,
      space: 2,
      children: [
        buildDescriptionField({
          id: 'healthDeclarationDescription',
          description: m.healthDeclarationDescription,
          marginBottom: 2,
        }),
        ...healthDeclarationQuestions.map((question, index) =>
          buildCustomField(
            {
              id: `healthDeclaration.${question}`,
              title: '',
              component: 'HealthDeclaration',
            },
            {
              title: index === 0 ? m.healthDeclarationTitle : undefined,
              label: m[`healthDeclaration${index + 1}` as keyof typeof m],
            },
          ),
        ),
        buildAlertMessageField({
          id: 'healthDeclaration.contactGlassesMismatch',
          message: m.healthDeclarationGlassesMismatch,
          alertType: 'warning',
          condition: (answers) =>
            getValueViaPath(
              answers,
              'healthDeclaration.contactGlassesMismatch',
            ) === true,
        }),
        buildDescriptionField({
          id: 'healthDeclarationCertificateDescription',
          description: m.healthDeclarationCertificateDescription,
          condition: declarationRequiresHealthCertificate,
        }),
        buildFileUploadField({
          id: 'healthCertificate',
          // No heading above the upload, as on the Læknisvottorð screen.
          title: '',
          uploadHeader: m.healthUploadHeader,
          uploadDescription: m.healthUploadDescription,
          uploadButtonLabel: m.healthUploadButton,
          maxSize: 4000000,
          uploadAccept: '.pdf, .jpg, .jpeg, .png',
          condition: declarationRequiresHealthCertificate,
        }),
      ],
    }),
  ],
})
