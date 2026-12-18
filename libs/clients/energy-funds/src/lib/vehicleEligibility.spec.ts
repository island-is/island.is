import { N2Ineligibility, getN2Ineligibility } from './vehicleEligibility'

describe('getN2Ineligibility', () => {
  const eligible = {
    vehicleGroup: 'N2',
    permittedMass: 5000,
    firstRegistrationDate: new Date('2027-01-01T00:00:00Z'),
  }

  it('accepts an N2 truck over 3,500 kg and under 7,000 kg first registered from 1 January 2027', () => {
    expect(getN2Ineligibility(eligible)).toBeUndefined()
    expect(
      getN2Ineligibility({ ...eligible, permittedMass: 3501 }),
    ).toBeUndefined()
    expect(
      getN2Ineligibility({ ...eligible, permittedMass: 6999 }),
    ).toBeUndefined()
  })

  it('refers an N2 truck of 7,000 kg or more to the fund', () => {
    expect(getN2Ineligibility({ ...eligible, permittedMass: 7000 })).toBe(
      N2Ineligibility.TOO_HEAVY,
    )
  })

  it('rejects an N2 truck of 3,500 kg or less, or with unknown weight', () => {
    expect(getN2Ineligibility({ ...eligible, permittedMass: 3500 })).toBe(
      N2Ineligibility.WEIGHT_NOT_ELIGIBLE,
    )
    expect(getN2Ineligibility({ ...eligible, permittedMass: null })).toBe(
      N2Ineligibility.WEIGHT_NOT_ELIGIBLE,
    )
  })

  it('rejects an N2 truck first registered before 1 January 2027', () => {
    expect(
      getN2Ineligibility({
        ...eligible,
        firstRegistrationDate: '2026-12-31T23:59:59Z',
      }),
    ).toBe(N2Ineligibility.REGISTERED_TOO_EARLY)
    expect(
      getN2Ineligibility({ ...eligible, firstRegistrationDate: undefined }),
    ).toBe(N2Ineligibility.REGISTERED_TOO_EARLY)
  })

  it('ignores other categories', () => {
    expect(
      getN2Ineligibility({
        vehicleGroup: 'N1',
        permittedMass: 9000,
        firstRegistrationDate: '2024-01-01',
      }),
    ).toBeUndefined()
    expect(getN2Ineligibility({ vehicleGroup: 'M1' })).toBeUndefined()
  })
})
