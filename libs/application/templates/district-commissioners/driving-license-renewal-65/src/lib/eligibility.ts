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
  // RLS's name for the category (withCategoryNames on currentLicense).
  description?: string | null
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

export interface CurrentCategory {
  code: string
  // RLS's name for the category, when the lookup worked.
  name?: string
  isExtended: boolean
}

// The extended list mixes cases (Bfar, Far, FAR); codes here are upper case.
const extendedCodes = extendedLicenseCategories.map((code) =>
  code.toUpperCase(),
)

/**
 * The categories on the current license, each once and in the registry's
 * order, marked as general (almenn) or extended (aukin) rights.
 */
export const getCurrentCategories = (
  externalData: ExternalData,
): CurrentCategory[] => {
  const license = getValueViaPath<CurrentLicense>(
    externalData,
    'currentLicense.data',
  )
  const seen = new Set<string>()
  return (license?.categories ?? []).flatMap((category) => {
    const code = category.nr?.toUpperCase()
    if (!code || seen.has(code)) {
      return []
    }
    seen.add(code)
    return [
      {
        code,
        name: category.description || undefined,
        isExtended: extendedCodes.includes(code),
      },
    ]
  })
}

/** The current license has an extended category (aukin ökuréttindi). */
export const hasExtendedRights = (
  externalData: ExternalData,
  answers: FormValue = {},
) => getApplicantFacts(externalData, answers).hasExtendedCategory
