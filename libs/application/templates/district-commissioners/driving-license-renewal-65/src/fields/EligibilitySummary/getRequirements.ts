import { Eligibility } from '../../lib/eligibility'
import { m } from '../../lib/messages'
import type { Requirement } from './ReviewSection'

/** One card per eligibility rule, in the order they are checked. */
export const getRequirements = (eligibility: Eligibility): Requirement[] => [
  {
    title: m.requirementAgeTitle,
    description: m.requirementAge,
    isMet: eligibility.isOldEnough,
  },
  {
    title: m.requirementFullLicenseTitle,
    description: m.requirementFullLicense,
    isMet: eligibility.hasFullBLicense,
  },
  {
    title: m.requirementNoExtendedTitle,
    description: m.requirementNoExtended,
    isMet: eligibility.hasNoExtendedCategory,
  },
  {
    title: m.requirementNoRemarksTitle,
    description: m.requirementNoRemarks,
    isMet: eligibility.hasNoBlockingRemarks,
  },
]
