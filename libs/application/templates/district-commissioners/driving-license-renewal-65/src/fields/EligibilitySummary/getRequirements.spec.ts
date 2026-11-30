import { getRequirements } from './getRequirements'
import { m } from '../../lib/messages'

const eligibility = {
  isOldEnough: true,
  hasFullBLicense: true,
  hasNoExtendedCategory: true,
  hasNoBlockingRemarks: true,
  isEligible: true,
}

describe('getRequirements', () => {
  it('has one card per rule, in order', () => {
    expect(getRequirements(eligibility).map((r) => r.title)).toEqual([
      m.requirementAgeTitle,
      m.requirementFullLicenseTitle,
      m.requirementNoExtendedTitle,
      m.requirementNoRemarksTitle,
    ])
  })

  it('marks only the failing rule as not met', () => {
    const cards = getRequirements({
      ...eligibility,
      hasFullBLicense: false,
      isEligible: false,
    })
    expect(cards.map((r) => r.isMet)).toEqual([true, false, true, true])
  })
})
