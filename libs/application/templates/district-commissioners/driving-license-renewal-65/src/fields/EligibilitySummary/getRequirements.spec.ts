import { getRequirements } from './getRequirements'
import { m } from '../../lib/messages'

const eligibility = {
  isOldEnough: true,
  hasFullBLicense: true,
  hasNoBlockingRemarks: true,
  registryAllowsRenewal: true,
  isEligible: true,
}

const refused = {
  result: false,
  errorCode: 'HAS_POINTS',
  messageIs: 'Of margir punktar',
  messageEn: 'Too many points',
}

describe('getRequirements', () => {
  it('has one card per rule, in order', () => {
    expect(getRequirements(eligibility).map((r) => r.title)).toEqual([
      m.requirementAgeTitle,
      m.requirementFullLicenseTitle,
      m.requirementRegistryTitle,
    ])
  })

  it('marks only the failing rule as not met', () => {
    const cards = getRequirements({
      ...eligibility,
      hasFullBLicense: false,
      isEligible: false,
    })
    expect(cards.map((r) => r.isMet)).toEqual([true, false, true])
  })

  describe('registry card', () => {
    const notAllowed = {
      ...eligibility,
      registryAllowsRenewal: false,
      isEligible: false,
    }
    const registryCard = (...args: Parameters<typeof getRequirements>) =>
      getRequirements(...args)[2]

    it('fails on a blocking remark that RLS allows', () => {
      const card = registryCard({
        ...eligibility,
        hasNoBlockingRemarks: false,
        isEligible: false,
      })
      expect(card.isMet).toBe(false)
      expect(card.description).toBe(m.requirementRegistryRemarks)
    })

    it('shows RLS refusal when both fail', () => {
      const card = registryCard(
        { ...notAllowed, hasNoBlockingRemarks: false },
        refused,
      )
      expect(card.isMet).toBe(false)
      expect(card.descriptionText).toBe('Of margir punktar')
    })

    it('shows RLS description in the page language', () => {
      expect(registryCard(notAllowed, refused, 'is').descriptionText).toBe(
        'Of margir punktar',
      )
      expect(registryCard(notAllowed, refused, 'en').descriptionText).toBe(
        'Too many points',
      )
    })

    it('falls back to our text with the error code', () => {
      const card = registryCard(
        notAllowed,
        { ...refused, messageIs: null, messageEn: null },
        'is',
      )
      expect(card.descriptionText).toBeUndefined()
      expect(card.description).toBe(m.requirementRegistryDenied)
      expect(card.descriptionValues).toEqual({ code: 'HAS_POINTS' })
    })

    it('refuses without a code when RLS gives none', () => {
      const card = registryCard(notAllowed, {
        result: false,
        errorCode: null,
        messageIs: null,
        messageEn: null,
      })
      expect(card.description).toBe(m.requirementRegistryRefused)
      expect(card.descriptionValues).toBeUndefined()
    })

    it('says no answer came when the check is missing', () => {
      expect(registryCard(notAllowed, undefined).description).toBe(
        m.requirementRegistryMissing,
      )
    })
  })
})
