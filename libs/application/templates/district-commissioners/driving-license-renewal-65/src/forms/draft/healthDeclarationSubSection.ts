import {
  buildAlertMessageField,
  buildCustomField,
  buildDescriptionField,
  buildMultiField,
  buildSubSection,
} from '@island.is/application/core'
import { m } from '../../lib/messages'
import { healthCertificateUpload } from './healthCertificateUpload'
import {
  answersHealthDeclaration,
  declarationScreenAsksForHealthCertificate,
  glassesMismatchQuestion,
  answeredYesToAny,
  healthDeclarationQuestions,
  showsYesNeedsCertificate,
} from '../../lib/health'

// The driving-license template's health declaration, for those under 75.
export const healthDeclarationSubSection = buildSubSection({
  id: 'healthDeclarationStep',
  title: m.healthDeclarationStepTitle,
  condition: answersHealthDeclaration,
  children: [
    buildMultiField({
      id: 'healthDeclarationMultiField',
      title: m.healthDeclarationStepTitle,
      description: m.healthDeclarationIntro,
      space: 2,
      children: [
        ...healthDeclarationQuestions.map((question, index) =>
          buildCustomField(
            {
              id: `healthDeclaration.${question}`,
              title: '',
              component: 'HealthDeclaration',
            },
            {
              first: index === 0,
              label: m[`healthDeclaration${index + 1}` as keyof typeof m],
            },
          ),
        ),
        buildAlertMessageField({
          id: 'healthDeclarationGlassesMismatchWarning',
          message: m.healthDeclarationGlassesMismatch,
          alertType: 'warning',
          marginTop: 4,
          marginBottom: 0,
          condition: (answers, externalData) =>
            glassesMismatchQuestion(answers, externalData) !== undefined,
        }),
        buildAlertMessageField({
          id: 'healthDeclarationYesNeedsCertificateWarning',
          message: m.healthDeclarationYesNeedsCertificate,
          alertType: 'warning',
          marginTop: 2,
          marginBottom: 0,
          condition: showsYesNeedsCertificate,
        }),
        // Until a warning above explains why, e.g. a vision remark.
        buildDescriptionField({
          id: 'healthDeclarationCertificateDescription',
          description: m.healthDeclarationCertificateDescription,
          space: 4,
          condition: (answers, externalData) =>
            declarationScreenAsksForHealthCertificate(answers, externalData) &&
            glassesMismatchQuestion(answers, externalData) === undefined &&
            !answeredYesToAny(answers),
        }),
        healthCertificateUpload(declarationScreenAsksForHealthCertificate),
      ],
    }),
  ],
})
