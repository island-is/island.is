import { getValueViaPath, YES } from '@island.is/application/core'
import { ExternalData, FormValue } from '@island.is/application/types'
import {
  extendedLicenseCategories,
  MINIMUM_AGE,
  remarksCannotRenew65,
  TEMPORARY_LICENSE_VALID_TO_CODE,
} from './constants'

// The registry can return categories without a code (`nr: null`).
interface LicenseCategory {
  nr?: string | null
  validToCode?: number
}

interface CurrentLicense {
  currentLicense: string | null
  categories?: LicenseCategory[]
  remarks?: { code: string }[]
}

// RLS's answer to "may this person apply for the 65+ renewal"
// (CanApplyForRenewal65Api).
export interface RegistryCanApply {
  result: boolean
  errorCode: string | null
  messageIs: string | null
  messageEn: string | null
}

export interface ApplicantFacts {
  age: number
  hasFullBLicense: boolean
  hasExtendedCategory: boolean
  hasBlockingRemarks: boolean
  registryAllowsRenewal: boolean
  registryCanApply?: RegistryCanApply
}

export interface Eligibility {
  isOldEnough: boolean
  hasFullBLicense: boolean
  hasNoBlockingRemarks: boolean
  registryAllowsRenewal: boolean
  isEligible: boolean
}

/** RLS's answer, or undefined when the lookup did not succeed. */
export const getRegistryCanApply = (
  externalData: ExternalData,
): RegistryCanApply | undefined =>
  getValueViaPath<string>(externalData, 'canApplyForRenewal65.status') ===
  'success'
    ? getValueViaPath<RegistryCanApply>(
        externalData,
        'canApplyForRenewal65.data',
      )
    : undefined

// TEMPORARY: with fake data on, the age comes from the answers, since the
// national registry lookup is not faked.
const getFakeAge = (answers: FormValue): number | undefined => {
  if (getValueViaPath<string>(answers, 'fakeData.useFakeData') !== YES) {
    return undefined
  }
  const age = Number(getValueViaPath<string>(answers, 'fakeData.age'))
  return Number.isFinite(age) && age > 0 ? age : undefined
}

/** The facts eligibility is decided on, read from the registry lookups. */
export const getApplicantFacts = (
  externalData: ExternalData,
  answers: FormValue = {},
): ApplicantFacts => {
  const license = getValueViaPath<CurrentLicense>(
    externalData,
    'currentLicense.data',
  )
  const categories = license?.categories ?? []
  const registryCanApply = getRegistryCanApply(externalData)

  return {
    age:
      getFakeAge(answers) ??
      getValueViaPath<number>(externalData, 'nationalRegistry.data.age') ??
      0,
    hasFullBLicense: categories.some(
      (category) =>
        category.nr?.toUpperCase() === 'B' &&
        category.validToCode !== TEMPORARY_LICENSE_VALID_TO_CODE,
    ),
    hasExtendedCategory: categories.some(
      (category) =>
        !!category.nr && extendedLicenseCategories.includes(category.nr),
    ),
    hasBlockingRemarks:
      license?.remarks?.some((remark) =>
        remarksCannotRenew65.includes(remark.code),
      ) ?? false,
    // A missing answer (lookup failed, or a draft from before the check)
    // does not pass: the applicant cannot be shown to be allowed.
    registryAllowsRenewal: registryCanApply?.result === true,
    registryCanApply,
  }
}

// Extended categories (aukin ökuréttindi) do not block the application: the
// applicant can still apply, and `hasExtendedRights` tells the rest of the
// form whether they have any.
export const getEligibility = (facts: ApplicantFacts): Eligibility => {
  const isOldEnough = facts.age >= MINIMUM_AGE
  const hasNoBlockingRemarks = !facts.hasBlockingRemarks

  return {
    isOldEnough,
    hasFullBLicense: facts.hasFullBLicense,
    hasNoBlockingRemarks,
    registryAllowsRenewal: facts.registryAllowsRenewal,
    isEligible:
      isOldEnough &&
      facts.hasFullBLicense &&
      hasNoBlockingRemarks &&
      facts.registryAllowsRenewal,
  }
}

export const isEligible = (
  externalData: ExternalData,
  answers: FormValue = {},
) => getEligibility(getApplicantFacts(externalData, answers)).isEligible

export interface CurrentRights {
  general: string[]
  extended: string[]
}

/**
 * The categories on the current license, split into general (almenn) and
 * extended (aukin) rights, each once and in the registry's order.
 */
export const getCurrentRights = (externalData: ExternalData): CurrentRights => {
  const license = getValueViaPath<CurrentLicense>(
    externalData,
    'currentLicense.data',
  )
  const codes = [
    ...new Set(
      (license?.categories ?? [])
        .map((category) => category.nr?.toUpperCase())
        .filter((code): code is string => !!code),
    ),
  ]
  return {
    general: codes.filter((code) => !extendedLicenseCategories.includes(code)),
    extended: codes.filter((code) => extendedLicenseCategories.includes(code)),
  }
}

/** The current license has an extended category (aukin ökuréttindi). */
export const hasExtendedRights = (
  externalData: ExternalData,
  answers: FormValue = {},
) => getApplicantFacts(externalData, answers).hasExtendedCategory
