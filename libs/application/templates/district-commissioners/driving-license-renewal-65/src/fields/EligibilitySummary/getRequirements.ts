import { Eligibility, RegistryCanApply } from '../../lib/eligibility'
import { m } from '../../lib/messages'
import type { Requirement } from './ReviewSection'

// RLS's verdict and our blocking remarks share one card, as in the
// driving-license template. RLS's own description of a refusal comes first.
const getRegistryRequirement = (
  eligibility: Eligibility,
  registryCanApply: RegistryCanApply | undefined,
  lang: string,
): Requirement => {
  const base = {
    title: m.requirementRegistryTitle,
    isMet:
      eligibility.registryAllowsRenewal && eligibility.hasNoBlockingRemarks,
  }
  if (eligibility.registryAllowsRenewal) {
    return {
      ...base,
      description: eligibility.hasNoBlockingRemarks
        ? m.requirementRegistry
        : m.requirementRegistryRemarks,
    }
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
  getRegistryRequirement(eligibility, registryCanApply, lang),
]
