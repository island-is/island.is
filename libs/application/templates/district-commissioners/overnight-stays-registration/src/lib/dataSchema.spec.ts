import { dataSchema } from './dataSchema'
import { getAdvertisementUrls, hasActiveAdvertisement } from '../utils'

describe('dataSchema', () => {
  it('supports persisted advertisement answers from before the repeater migration', () => {
    const answers = {
      noActiveAdvertisement: false,
      advertisementUrls: [' https://example.com/listing '],
    }

    expect(hasActiveAdvertisement(answers)).toBe(true)
    expect(getAdvertisementUrls(answers)).toEqual([
      'https://example.com/listing',
    ])
    expect(
      hasActiveAdvertisement({
        ...answers,
        noActiveAdvertisement: true,
      }),
    ).toBe(false)
    expect(dataSchema.partial().safeParse(answers).success).toBe(true)
  })

  it('accepts cleared advertisements when no active advertisement is selected', () => {
    expect(
      dataSchema.partial().safeParse({
        noActiveAdvertisement: ['true'],
        advertisements: '',
      }).success,
    ).toBe(true)
    expect(
      dataSchema.partial().safeParse({
        noActiveAdvertisement: ['true'],
        advertisements: [],
      }).success,
    ).toBe(true)
  })

  it('only validates amounts for the selected pricing method', () => {
    const staleAmounts = {
      '2024-01-30_2024-02-02': null,
      '2024-03-05_2024-03-08': null,
    }

    expect(
      dataSchema.partial().safeParse({
        pricing: {
          method: 'monthly',
          monthlyAmounts: { month0: '10.000' },
          perVisitAmounts: staleAmounts,
        },
      }).success,
    ).toBe(true)

    expect(
      dataSchema.partial().safeParse({
        pricing: {
          method: 'perVisit',
          monthlyAmounts: staleAmounts,
          perVisitAmounts: {
            '2024-01-30_2024-02-02': '10.000',
          },
        },
      }).success,
    ).toBe(true)

    expect(
      dataSchema.partial().safeParse({
        pricing: {
          method: 'perVisit',
          monthlyAmounts: {},
          perVisitAmounts: staleAmounts,
        },
      }).success,
    ).toBe(false)
  })

  it('requires every active income value while accepting zero income', () => {
    expect(
      dataSchema.partial().safeParse({
        pricing: {
          method: 'monthly',
          monthlyAmounts: { month0: '' },
          perVisitAmounts: {},
        },
      }).success,
    ).toBe(false)

    expect(
      dataSchema.partial().safeParse({
        pricing: {
          method: 'perVisit',
          monthlyAmounts: {},
          perVisitAmounts: {
            '2024-01-30_2024-02-02': '   ',
          },
        },
      }).success,
    ).toBe(false)

    expect(
      dataSchema.partial().safeParse({
        pricing: {
          method: 'monthly',
          monthlyAmounts: { month0: '0' },
          perVisitAmounts: {},
        },
      }).success,
    ).toBe(true)
  })
})
