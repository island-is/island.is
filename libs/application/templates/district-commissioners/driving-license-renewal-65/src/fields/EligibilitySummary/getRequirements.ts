import { Eligibility, RegistryCanApply } from '../../lib/eligibility'
import { m } from '../../lib/messages'
import type { Requirement } from './ReviewSection'

/** The registry card's text: RLS's own description of a refusal when it has one. */
const getRegistryRequirement = (
  eligibility: Eligibility,
  registryCanApply: RegistryCanApply | undefined,
  lang: string,
): Requirement => {
  const base = {
    title: m.requirementRegistryTitle,
    isMet: eligibility.registryAllowsRenewal,
  }
  if (eligibility.registryAllowsRenewal) {
    return { ...base, description: m.requirementRegistry }
  }
  if (!registryCanApply) {
    return { ...base, description: m.requirementRegistryMissing }
  }
  const rlsMessage =
    lang === 'en'
      ? registryCanApply.messageEn ?? registryCanApply.messageIs
      : registryCanApply.messageIs ?? registryCanApply.messageEn
  if (rlsMessage) {
    return {
      ...base,
      description: m.requirementRegistryDenied,
      descriptionText: rlsMessage,
    }
  }
  return registryCanApply.errorCode
    ? {
        ...base,
        description: m.requirementRegistryDenied,
        descriptionValues: { code: registryCanApply.errorCode },
      }
    : { ...base, description: m.requirementRegistryRefused }
}

/** One card per eligibility rule, in the order they are checked. */
export const getRequirements = (
  eligibility: Eligibility,
  registryCanApply?: RegistryCanApply,
  lang = 'is',
): Requirement[] => [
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
    title: m.requirementNoRemarksTitle,
    description: m.requirementNoRemarks,
    isMet: eligibility.hasNoBlockingRemarks,
  },
  getRegistryRequirement(eligibility, registryCanApply, lang),
]
