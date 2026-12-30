import { getValueViaPath, YES } from '@island.is/application/core'
import { ExternalData, FormValue } from '@island.is/application/types'
import { isRunningOnEnvironment } from '@island.is/shared/utils'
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

// CanApplyForRenewal65Api's answer.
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

const getRegistryCanApply = (
  externalData: ExternalData,
): RegistryCanApply | undefined => {
  if (
    getValueViaPath<string>(externalData, 'canApplyForRenewal65.status') !==
    'success'
  ) {
    return undefined
  }
  const answer = getValueViaPath<RegistryCanApply & { lookupFailed?: boolean }>(
    externalData,
    'canApplyForRenewal65.data',
  )
  return answer?.lookupFailed ? undefined : answer
}

// TEMPORARY: fake data is ignored in production, whatever the answers say,
// since the feature flag only hides its screen.
export const usesFakeData = (answers: FormValue) =>
  !isRunningOnEnvironment('production') &&
  getValueViaPath<string>(answers, 'fakeData.useFakeData') === YES

// TEMPORARY: the national registry is not faked, so fake data sets the age.
const getFakeAge = (answers: FormValue): number | undefined => {
  if (!usesFakeData(answers)) {
    return undefined
  }
  const age = Number(getValueViaPath<string>(answers, 'fakeData.age'))
  return Number.isFinite(age) && age > 0 ? age : undefined
}

// The extended list mixes cases (Bfar, Far, FAR); codes here are upper case.
const extendedCodes = extendedLicenseCategories.map((code) =>
  code.toUpperCase(),
)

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
    hasExtendedCategory: categories.some((category) =>
      extendedCodes.includes(category.nr?.toUpperCase() ?? ''),
    ),
    hasBlockingRemarks:
      license?.remarks?.some((remark) =>
        remarksCannotRenew65.includes(remark.code),
      ) ?? false,
    // A missing answer does not pass.
    registryAllowsRenewal: registryCanApply?.result === true,
    registryCanApply,
  }
}

// Extended categories (aukin ökuréttindi) do not block the renewal.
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
  name?: string
  isExtended: boolean
}

// Each category once, in the registry's order.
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

export const hasExtendedRights = (
  externalData: ExternalData,
  answers: FormValue = {},
) => getApplicantFacts(externalData, answers).hasExtendedCategory
