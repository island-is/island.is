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

// The driving-license template's health declaration (the questions in
// subSectionHealthDeclaration), shown to every applicant under 75 before the
// renewal type screen; 75 and over skip it. As there, a "yes" answer (or a
// vision remark on the license) brings up a certificate upload on the same
// screen.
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
        // Below all the questions: why a certificate is needed. Each warning
        // updates as the questions are answered.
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
        // Only before the warnings above can explain it, e.g. a vision remark
        // on the license before the vision questions are answered.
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
