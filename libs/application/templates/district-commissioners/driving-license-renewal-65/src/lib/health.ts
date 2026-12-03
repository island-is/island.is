import { getValueViaPath, NO, YES } from '@island.is/application/core'
import { ExternalData, FormValue } from '@island.is/application/types'
import { HEALTH_CERTIFICATE_REQUIRED_AGE, RenewalType } from './constants'
import { getApplicantFacts, hasExtendedRights } from './eligibility'

/**
 * 75 or older: the applicant always renews with a health certificate, so the
 * renewal type screen is skipped and any stored `renewalType` is ignored. The
 * age is the same one eligibility uses (the fake age while fake data is on).
 */
export const mustRenewWithHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  getApplicantFacts(externalData, answers).age >=
  HEALTH_CERTIFICATE_REQUIRED_AGE

/**
 * Under 75: the applicant always answers the health declaration, before
 * choosing the renewal type. 75 and over never see it (they always upload a
 * certificate), so any stored `healthDeclaration` is ignored for them.
 */
export const answersHealthDeclaration = (
  answers: FormValue,
  externalData: ExternalData,
) => !mustRenewWithHealthCertificate(answers, externalData)

/**
 * Under 75 with extended rights (aukin ökuréttindi): the applicant chooses
 * the renewal type, since only a certificate keeps those rights. Without
 * extended rights there is nothing to keep, so the screen is skipped and any
 * stored `renewalType` is ignored.
 */
export const choosesRenewalType = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  !mustRenewWithHealthCertificate(answers, externalData) &&
  hasExtendedRights(externalData, answers)

/**
 * Renews with a health certificate: 75 or over, or chose to on the renewal
 * type screen. A stored choice from a screen not shown is ignored, so read the
 * renewal type only through this check.
 */
export const isRenewingWithHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  mustRenewWithHealthCertificate(answers, externalData) ||
  (choosesRenewalType(answers, externalData) &&
    getValueViaPath(answers, 'renewalType') ===
      RenewalType.WITH_HEALTH_CERTIFICATE)

// The health declaration's questions, in order. Same ids as the
// driving-license template's `healthDeclaration` answers.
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

/**
 * The current license has a vision remark (code `01`, or `01.xx`). The
 * driving-license template gets this from its glassesCheck action, which looks
 * for the same code on all of the applicant's licenses; this template has no
 * API module, so it reads the current license from the shared lookup.
 */
export const hasGlassesRemark = (externalData: ExternalData) =>
  (
    getValueViaPath<{ code?: string | null }[]>(
      externalData,
      'currentLicense.data.remarks',
    ) ?? []
  ).some(({ code }) => code === '01' || !!code?.startsWith('01.'))

/**
 * The first vision question whose answer contradicts the license, if any: a
 * "no" when the license has a vision remark, or a "yes" when it has none. The
 * glasses warning shows when there is one. Same rule as the driving-license
 * template's HealthDeclaration field.
 */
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

/** Every health question is answered "yes" or "no". */
export const answeredAllHealthQuestions = (answers: FormValue) =>
  healthDeclarationQuestions.every((question) =>
    [YES, NO].includes(
      getValueViaPath<string>(answers, `healthDeclaration.${question}`) ?? '',
    ),
  )

/** At least one health question is answered "yes". */
export const answeredYesToAny = (answers: FormValue) =>
  healthDeclarationQuestions.some(
    (question) =>
      getValueViaPath<string>(answers, `healthDeclaration.${question}`) === YES,
  )

/**
 * The "yes means a certificate" warning below the questions: any "yes", unless
 * the glasses warning already shows (one warning is enough).
 */
export const showsYesNeedsCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  answeredYesToAny(answers) &&
  glassesMismatchQuestion(answers, externalData) === undefined

/**
 * The health declaration asks for a certificate: a question is answered "yes",
 * or the license has a vision remark. Same rule as the driving-license
 * template's needsHealthCertificateCondition (without its HealthRemarks part,
 * which this template does not show).
 */
export const declarationRequiresHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) => answeredYesToAny(answers) || hasGlassesRemark(externalData)

/**
 * The certificate upload appears on the health declaration screen: the
 * applicant is under 75 and the declaration asks for one. The renewal type is
 * chosen after this screen, so it plays no part here.
 */
export const declarationScreenAsksForHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  answersHealthDeclaration(answers, externalData) &&
  declarationRequiresHealthCertificate(answers, externalData)

/**
 * The applicant uploads a health certificate: they are 75 or over, chose to
 * renew with one, or their health declaration asks for it.
 */
export const needsHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  isRenewingWithHealthCertificate(answers, externalData) ||
  declarationScreenAsksForHealthCertificate(answers, externalData)

/**
 * The renewal type screen asks for the certificate: the applicant chose to
 * renew with one and the health declaration has not already asked for it. One
 * certificate serves both, so a file uploaded on the declaration screen is not
 * asked for again.
 */
export const renewalScreenAsksForHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  choosesRenewalType(answers, externalData) &&
  isRenewingWithHealthCertificate(answers, externalData) &&
  !declarationScreenAsksForHealthCertificate(answers, externalData)

/**
 * Chose to renew with a certificate after the health declaration already
 * asked for one: the renewal type screen says that certificate is used.
 */
export const usesDeclarationCertificateForRenewal = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  choosesRenewalType(answers, externalData) &&
  isRenewingWithHealthCertificate(answers, externalData) &&
  declarationScreenAsksForHealthCertificate(answers, externalData)

/**
 * `healthCertificate` should be dropped from the form: it holds an empty list
 * (which the schema rejects, so Continue would fail with an error the hidden
 * upload cannot show), or the applicant no longer needs a certificate (so an
 * abandoned file is not submitted). A file the applicant still needs is kept.
 */
export const shouldClearHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) => {
  const files = getValueViaPath<unknown[]>(answers, 'healthCertificate')
  if (files === undefined) return false
  return (
    (Array.isArray(files) && files.length === 0) ||
    !needsHealthCertificate(answers, externalData)
  )
}
