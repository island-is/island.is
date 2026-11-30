import { getValueViaPath, NO, YES } from '@island.is/application/core'
import { ExternalData, FormValue } from '@island.is/application/types'
import { HEALTH_CERTIFICATE_REQUIRED_AGE, RenewalType } from './constants'
import { getApplicantFacts } from './eligibility'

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

// The branch decides which screen follows the renewal type screen: the health
// declaration (without a certificate) or the certificate upload (with one).
// Answers from a branch not taken stay stored, so read a branch's answers only
// through these checks.
export const isRenewingWithoutHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  !mustRenewWithHealthCertificate(answers, externalData) &&
  getValueViaPath(answers, 'renewalType') ===
    RenewalType.WITHOUT_HEALTH_CERTIFICATE

export const isRenewingWithHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  mustRenewWithHealthCertificate(answers, externalData) ||
  getValueViaPath(answers, 'renewalType') ===
    RenewalType.WITH_HEALTH_CERTIFICATE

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
 * An answer to either vision question contradicts the license: a "no" when
 * the license has a vision remark, or a "yes" when it has none. Same rule as
 * the driving-license template's HealthDeclaration field.
 */
export const hasVisionMismatch = (
  hasGlasses: boolean,
  usesContactGlasses?: string,
  hasReducedPeripheralVision?: string,
) =>
  [usesContactGlasses, hasReducedPeripheralVision].some(
    (answer) =>
      (hasGlasses && answer === NO) || (!hasGlasses && answer === YES),
  )

/**
 * The health declaration asks for a certificate: a question is answered "yes",
 * or the license has a vision remark. Same rule as the driving-license
 * template's needsHealthCertificateCondition (without its HealthRemarks part,
 * which this template does not show).
 */
export const declarationRequiresHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  Object.values(
    getValueViaPath<Record<string, unknown>>(answers, 'healthDeclaration') ??
      {},
  ).includes(YES) || hasGlassesRemark(externalData)

/**
 * The applicant uploads a health certificate: they chose to renew with one, or
 * they renew without one but their health declaration asks for it.
 */
export const needsHealthCertificate = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  isRenewingWithHealthCertificate(answers, externalData) ||
  (isRenewingWithoutHealthCertificate(answers, externalData) &&
    declarationRequiresHealthCertificate(answers, externalData))
