import {
  canDefendantAppealVerdict,
  courtOfAppealsOnlyInformationForDefendant,
  districtCourtOnlyInformationForDefendant,
  getCourtOfAppealsInformationForDefendantEntries,
  getDistrictCourtInformationForDefendantEntries,
  InformationForDefendant,
  informationForDefendantMap,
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

  it('covers every map entry in exactly one of the two UI lists', () => {
    const district = new Set(
      getDistrictCourtInformationForDefendantEntries().map(([value]) => value),
    )
    const courtOfAppeals = new Set(
      getCourtOfAppealsInformationForDefendantEntries().map(([value]) => value),
    )

    for (const value of informationForDefendantMap.keys()) {
      const inDistrict = district.has(value)
      const inCourtOfAppeals = courtOfAppeals.has(value)

      expect(inDistrict || inCourtOfAppeals).toBe(true)
      expect(inDistrict && inCourtOfAppeals).toBe(
        !districtCourtOnlyInformationForDefendant.has(value) &&
          !courtOfAppealsOnlyInformationForDefendant.has(value),
      )
    }
  })

  it('hides Supreme Court instructions from the district-court list', () => {
    expect(
      getDistrictCourtInformationForDefendantEntries().map(([value]) => value),
    ).not.toContain(
      InformationForDefendant.INFORMATION_ON_APPEAL_TO_SUPREME_COURT,
    )
  })

  it('hides district-only blocks from the Court of Appeals list', () => {
    const values = getCourtOfAppealsInformationForDefendantEntries().map(
      ([value]) => value,
    )

    expect(values).not.toContain(
      InformationForDefendant.INSTRUCTIONS_ON_REOPENING_OUT_OF_COURT_CASES,
    )
    expect(values).not.toContain(
      InformationForDefendant.INFORMATION_ON_APPEAL_TO_COURT_OF_APPEALS,
    )
    expect(values).toContain(
      InformationForDefendant.INFORMATION_ON_APPEAL_TO_SUPREME_COURT,
    )
  })

  it('states the leave exception when Landsréttur convicts after a district-court acquittal', () => {
    const description = informationForDefendantMap.get(
      InformationForDefendant.INFORMATION_ON_APPEAL_TO_SUPREME_COURT,
    )?.description
    const text = (value?: string) => value?.replace(/\s+/g, ' ')

    expect(text(description?.is)).toContain(
      'sýknaður af ákæruefni í héraðsdómi en sakfelldur fyrir Landsrétti',
    )
    expect(text(description?.is)).toContain(
      'ósk ákæruvaldsins þér til hagsbóta',
    )
    expect(text(description?.en)).toContain(
      'acquitted of the charge in the district court but convicted by the Landsréttur Court',
    )
    expect(text(description?.en)).toContain(
      'at the request of the prosecution for your benefit',
    )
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
