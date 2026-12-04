import { ExternalData } from '@island.is/application/types'
import {
  getApplicantFacts,
  getEligibility,
  hasExtendedRights,
  isEligible,
} from './eligibility'

const externalData = ({
  age = 70,
  categories = [{ nr: 'B', validToCode: 9 }],
  remarks = [] as { code: string }[],
} = {}): ExternalData =>
  ({
    nationalRegistry: { data: { age }, date: new Date(), status: 'success' },
    currentLicense: {
      data: { currentLicense: 'B', categories, remarks },
      date: new Date(),
      status: 'success',
    },
  } as ExternalData)

describe('eligibility', () => {
  it('accepts a 65+ applicant with a full B license', () => {
    expect(isEligible(externalData())).toBe(true)
  })

  it('accepts exactly 65', () => {
    expect(isEligible(externalData({ age: 65 }))).toBe(true)
  })

  it('rejects an applicant under 65', () => {
    const result = getEligibility(getApplicantFacts(externalData({ age: 64 })))
    expect(result.isOldEnough).toBe(false)
    expect(result.isEligible).toBe(false)
  })

  it('rejects when registry data is missing', () => {
    expect(isEligible({} as ExternalData)).toBe(false)
  })

  // TEMPORARY: remove with fakeDataSubSection.
  it('uses the fake age only while fake data is on', () => {
    const young = externalData({ age: 40 })
    expect(
      isEligible(young, { fakeData: { useFakeData: 'yes', age: '70' } }),
    ).toBe(true)
    expect(
      isEligible(young, { fakeData: { useFakeData: 'no', age: '70' } }),
    ).toBe(false)
  })

  it('handles categories without a code from the registry', () => {
    const data = externalData({
      categories: [
        { nr: null as unknown as string, validToCode: 9 },
        { nr: 'B', validToCode: 9 },
      ],
    })
    expect(isEligible(data)).toBe(true)
  })

  it('rejects a temporary B license', () => {
    expect(
      isEligible(externalData({ categories: [{ nr: 'B', validToCode: 8 }] })),
    ).toBe(false)
  })

  it('accepts an applicant with an extended category and detects it', () => {
    const data = externalData({
      categories: [
        { nr: 'B', validToCode: 9 },
        { nr: 'C', validToCode: 9 },
      ],
    })
    expect(isEligible(data)).toBe(true)
    expect(hasExtendedRights(data)).toBe(true)
  })

  it('detects no extended rights on a plain B license', () => {
    expect(
      hasExtendedRights(
        externalData({ categories: [{ nr: 'B', validToCode: 9 }] }),
      ),
    ).toBe(false)
  })

  it.each(['400', '450', '95'])('rejects blocking remark %s', (code) => {
    expect(isEligible(externalData({ remarks: [{ code }] }))).toBe(false)
  })

  it('ignores other remarks', () => {
    expect(isEligible(externalData({ remarks: [{ code: '01' }] }))).toBe(true)
  })
})
