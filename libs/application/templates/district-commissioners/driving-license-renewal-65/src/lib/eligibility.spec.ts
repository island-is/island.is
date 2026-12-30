import { ExternalData } from '@island.is/application/types'
import { isRunningOnEnvironment } from '@island.is/shared/utils'
import {
  getApplicantFacts,
  getCurrentCategories,
  getEligibility,
  hasExtendedRights,
  isEligible,
  RegistryCanApply,
} from './eligibility'

jest.mock('@island.is/shared/utils', () => ({
  isRunningOnEnvironment: jest.fn(() => false),
}))

const externalData = ({
  age = 70,
  categories = [{ nr: 'B', validToCode: 9 }] as {
    nr: string
    validToCode: number
    description?: string
  }[],
  remarks = [] as { code: string }[],
  canApply = {
    result: true,
    errorCode: null,
    messageIs: null,
    messageEn: null,
  } as RegistryCanApply | null,
} = {}): ExternalData =>
  ({
    nationalRegistry: { data: { age }, date: new Date(), status: 'success' },
    currentLicense: {
      data: { currentLicense: 'B', categories, remarks },
      date: new Date(),
      status: 'success',
    },
    ...(canApply && {
      canApplyForRenewal65: {
        data: canApply,
        date: new Date(),
        status: 'success',
      },
    }),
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

  it('rejects when RLS refuses the renewal', () => {
    const data = externalData({
      canApply: {
        result: false,
        errorCode: 'HAS_DEPRIVATION',
        messageIs: 'Svipting',
        messageEn: 'Deprivation',
      },
    })
    const result = getEligibility(getApplicantFacts(data))
    expect(result.registryAllowsRenewal).toBe(false)
    expect(result.isEligible).toBe(false)
  })

  it('rejects when the RLS check is missing or failed', () => {
    expect(isEligible(externalData({ canApply: null }))).toBe(false)
    const failed = {
      ...externalData({ canApply: null }),
      canApplyForRenewal65: {
        data: {},
        date: new Date(),
        status: 'failure',
        reason: 'down',
      },
    } as ExternalData
    expect(isEligible(failed)).toBe(false)
  })

  it('treats a canApply lookup that could not reach RLS as no answer', () => {
    const data = externalData({
      canApply: {
        result: false,
        errorCode: null,
        messageIs: null,
        messageEn: null,
        lookupFailed: true,
      } as RegistryCanApply,
    })
    expect(isEligible(data)).toBe(false)
    expect(getApplicantFacts(data).registryCanApply).toBeUndefined()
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

  // TEMPORARY: remove with fakeDataSubSection.
  it('ignores fake data in production', () => {
    jest.mocked(isRunningOnEnvironment).mockReturnValueOnce(true)
    expect(
      isEligible(externalData({ age: 40 }), {
        fakeData: { useFakeData: 'yes', age: '70' },
      }),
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

  it.each(['BFAR', 'bfar', 'c1', 'FAR'])(
    'detects extended category %s whatever its case',
    (nr) => {
      expect(
        hasExtendedRights(
          externalData({
            categories: [
              { nr: 'B', validToCode: 9 },
              { nr, validToCode: 9 },
            ],
          }),
        ),
      ).toBe(true)
    },
  )

  it.each(['400', '450', '95'])('rejects blocking remark %s', (code) => {
    expect(isEligible(externalData({ remarks: [{ code }] }))).toBe(false)
  })

  it('ignores other remarks', () => {
    expect(isEligible(externalData({ remarks: [{ code: '01' }] }))).toBe(true)
  })
})

describe('getCurrentCategories', () => {
  it('marks extended categories, once each, in order', () => {
    const data = externalData({
      categories: [
        { nr: 'B', validToCode: 9, description: 'Fólksbifreið' },
        { nr: 'C1', validToCode: 9 },
        { nr: 'c', validToCode: 9 },
        { nr: 'Bfar', validToCode: 9 },
        { nr: 'B', validToCode: 9 },
        { nr: null as unknown as string, validToCode: 9 },
      ],
    })
    expect(getCurrentCategories(data)).toEqual([
      { code: 'B', name: 'Fólksbifreið', isExtended: false },
      { code: 'C1', isExtended: true },
      { code: 'C', isExtended: true },
      { code: 'BFAR', isExtended: true },
    ])
  })

  it('is empty without registry data', () => {
    expect(getCurrentCategories({} as ExternalData)).toEqual([])
  })
})
