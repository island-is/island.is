import {
  canDefendantAppealVerdict,
  courtOfAppealsOnlyInformationForDefendant,
  districtCourtOnlyInformationForDefendant,
  getCourtOfAppealsInformationForDefendantEntries,
  getDistrictCourtInformationForDefendantEntries,
  ServiceRequirement,
} from './verdict'

describe('information for defendant court filters', () => {
  it('keeps the district-court and Court of Appeals blocks disjoint', () => {
    for (const value of districtCourtOnlyInformationForDefendant) {
      expect(courtOfAppealsOnlyInformationForDefendant.has(value)).toBe(false)
    }
  })

  it('lists the Court of Appeals blocks from the service design', () => {
    expect(
      getCourtOfAppealsInformationForDefendantEntries().map(
        ([, { label }]) => label.is,
      ),
    ).toEqual([
      'Upplýsingar um áfrýjun til Hæstaréttar og áfrýjunarfresti',
      'Þýðing skilorðsbundinnar refsingar og skilorðsrofs',
      'Þýðing sviptingar ökuréttinda',
      'Þýðing vararefsingar fésekta',
      'Upplýsingar um skilyrði og umsókn um samfélagsþjónustu',
      'Upplýsingar um greiðslu sekta, sakarkostnaðar og bóta',
      'Upplýsingar um upptöku peninga og muna',
    ])
  })

  it('lists the district-court blocks in their existing order', () => {
    expect(
      getDistrictCourtInformationForDefendantEntries().map(
        ([, { label }]) => label.is,
      ),
    ).toEqual([
      'Leiðbeiningar um endurupptöku útivistarmála',
      'Upplýsingar um áfrýjun til Landsréttar og áfrýjunarfresti',
      'Þýðing skilorðsbundinnar refsingar og skilorðsrofs',
      'Þýðing sviptingar ökuréttinda',
      'Þýðing vararefsingar fésekta',
      'Upplýsingar um skilyrði og umsókn um samfélagsþjónustu',
      'Upplýsingar um greiðslu sekta, sakarkostnaðar og bóta',
      'Upplýsingar um upptöku peninga og muna',
    ])
  })
})

describe('canDefendantAppealVerdict', () => {
  it('should not allow an appeal when there is no verdict', () => {
    expect(canDefendantAppealVerdict()).toBe(false)
    expect(canDefendantAppealVerdict(null)).toBe(false)
  })

  it('should not allow an appeal of a default judgement', () => {
    expect(
      canDefendantAppealVerdict({
        isDefaultJudgement: true,
        serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
      }),
    ).toBe(false)
  })

  it('should allow an appeal when the defendant was present in court', () => {
    expect(
      canDefendantAppealVerdict({
        serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
      }),
    ).toBe(true)
  })

  it('should allow an appeal when a required service has taken place', () => {
    expect(
      canDefendantAppealVerdict({
        serviceRequirement: ServiceRequirement.REQUIRED,
        serviceDate: '2026-06-01T00:00:00.000Z',
      }),
    ).toBe(true)
  })

  it('should not allow an appeal while a required service is pending', () => {
    expect(
      canDefendantAppealVerdict({
        serviceRequirement: ServiceRequirement.REQUIRED,
      }),
    ).toBe(false)
  })

  it('should not allow an appeal when service is not required', () => {
    expect(
      canDefendantAppealVerdict({
        serviceRequirement: ServiceRequirement.NOT_REQUIRED,
        serviceDate: '2026-06-01T00:00:00.000Z',
      }),
    ).toBe(false)
  })
})
