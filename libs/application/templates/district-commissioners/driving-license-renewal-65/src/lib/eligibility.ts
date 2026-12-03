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

export interface ApplicantFacts {
  age: number
  hasFullBLicense: boolean
  hasExtendedCategory: boolean
  hasBlockingRemarks: boolean
}

export interface Eligibility {
  isOldEnough: boolean
  hasFullBLicense: boolean
  hasNoBlockingRemarks: boolean
  isEligible: boolean
}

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
    isEligible: isOldEnough && facts.hasFullBLicense && hasNoBlockingRemarks,
  }
}

export const isEligible = (
  externalData: ExternalData,
  answers: FormValue = {},
) => getEligibility(getApplicantFacts(externalData, answers)).isEligible

/** The current license has an extended category (aukin ökuréttindi). */
export const hasExtendedRights = (
  externalData: ExternalData,
  answers: FormValue = {},
) => getApplicantFacts(externalData, answers).hasExtendedCategory
