import { getValueViaPath, NO, YES } from '@island.is/application/core'
import { ExternalData, FormValue } from '@island.is/application/types'
import { HEALTH_CERTIFICATE_REQUIRED_AGE, RenewalType } from './constants'
import { getApplicantFacts, hasExtendedRights } from './eligibility'

// 75+: always a certificate; no renewal type or declaration.
export const mustRenewWithHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  getApplicantFacts(externalData, answers).age >=
  HEALTH_CERTIFICATE_REQUIRED_AGE

export const answersHealthDeclaration = (
  answers: FormValue,
  externalData: ExternalData,
) => !mustRenewWithHealthCertificate(answers, externalData)

// Only a certificate keeps extended rights, so only their holders choose.
export const choosesRenewalType = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  !mustRenewWithHealthCertificate(answers, externalData) &&
  hasExtendedRights(externalData, answers)

// Read `renewalType` only through this: a skipped screen's choice is ignored.
export const isRenewingWithHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  mustRenewWithHealthCertificate(answers, externalData) ||
  (choosesRenewalType(answers, externalData) &&
    getValueViaPath(answers, 'renewalType') ===
      RenewalType.WITH_HEALTH_CERTIFICATE)

// Same ids as the driving-license template's `healthDeclaration`.
export const healthDeclarationQuestions = [
  'usesContactGlasses',
  'hasReducedPeripheralVision',
  'hasEpilepsy',
  'hasHeartDisease',
  'hasMentalIllness',
  'usesMedicalDrugs',
  'isAlcoholic',
  'hasDiabetes',
  'isDisabled',
  'hasOtherDiseases',
] as const

// Vision remark on the current license: code `01` or `01.xx`.
export const hasGlassesRemark = (externalData: ExternalData) =>
  (
    getValueViaPath<{ code?: string | null }[]>(
      externalData,
      'currentLicense.data.remarks',
    ) ?? []
  ).some(({ code }) => code === '01' || !!code?.startsWith('01.'))

// The first vision answer contradicting the license (as in driving-license).
export const glassesMismatchQuestion = (
  answers: FormValue,
  externalData: ExternalData,
): 'usesContactGlasses' | 'hasReducedPeripheralVision' | undefined => {
  const contradictingAnswer = hasGlassesRemark(externalData) ? NO : YES
  return (['usesContactGlasses', 'hasReducedPeripheralVision'] as const).find(
    (question) =>
      getValueViaPath<string>(answers, `healthDeclaration.${question}`) ===
      contradictingAnswer,
  )
}

export const answeredAllHealthQuestions = (answers: FormValue) =>
  healthDeclarationQuestions.every((question) =>
    [YES, NO].includes(
      getValueViaPath<string>(answers, `healthDeclaration.${question}`) ?? '',
    ),
  )

export const answeredYesToAny = (answers: FormValue) =>
  healthDeclarationQuestions.some(
    (question) =>
      getValueViaPath<string>(answers, `healthDeclaration.${question}`) === YES,
  )

// One warning is enough: not shown when the glasses warning is.
export const showsYesNeedsCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  answeredYesToAny(answers) &&
  glassesMismatchQuestion(answers, externalData) === undefined

export const declarationRequiresHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) => answeredYesToAny(answers) || hasGlassesRemark(externalData)

export const declarationScreenAsksForHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  answersHealthDeclaration(answers, externalData) &&
  declarationRequiresHealthCertificate(answers, externalData)

export const needsHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  isRenewingWithHealthCertificate(answers, externalData) ||
  declarationScreenAsksForHealthCertificate(answers, externalData)

// "With" chosen on the renewal type screen. One certificate serves both
// screens: it is uploaded there only when the declaration did not ask for it.
const choseWithHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  choosesRenewalType(answers, externalData) &&
  isRenewingWithHealthCertificate(answers, externalData)

export const renewalScreenAsksForHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  choseWithHealthCertificate(answers, externalData) &&
  !declarationScreenAsksForHealthCertificate(answers, externalData)

export const usesDeclarationCertificateForRenewal = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  choseWithHealthCertificate(answers, externalData) &&
  declarationScreenAsksForHealthCertificate(answers, externalData)

// Clear an empty list once the current screen hides its upload: the schema
// rejects it, and a hidden upload cannot show the error. While the upload is
// shown the empty list stays, so Continue is blocked until a file is uploaded.
// A file is kept even when no longer needed: a hidden upload is not saved, so
// clearing it only in the form would leave it on the server. It is sent only
// while needsHealthCertificate holds.
export const shouldClearHealthCertificate = (
  answers: FormValue,
  screenShowsUpload: boolean,
) => {
  const files = getValueViaPath<unknown[]>(answers, 'healthCertificate')
  return Array.isArray(files) && files.length === 0 && !screenShowsUpload
}
