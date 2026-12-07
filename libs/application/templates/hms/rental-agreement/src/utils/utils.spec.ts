import { ExternalData } from '@island.is/application/types'
import {
  getLatestRentalPeriodStartDate,
  isRentalPeriodStartDateBeyondCeiling,
  isRentalPeriodStartDateTooFarAhead,
  parseConsumerIndexMonth,
} from './utils'

describe('parseConsumerIndexMonth', () => {
  // Its timezone case is in utils.timezone.spec.ts
  it('reads the month from the stored instant', () => {
    expect(parseConsumerIndexMonth('2027-01-01T00:00:00.000Z')).toEqual(
      new Date(2027, 0, 1),
    )
  })

  it('returns undefined for an unparseable month', () => {
    expect(parseConsumerIndexMonth('not-a-month')).toBeUndefined()
  })

  it('returns undefined for a month that is not a string', () => {
    expect(parseConsumerIndexMonth(undefined)).toBeUndefined()
    expect(parseConsumerIndexMonth(null)).toBeUndefined()
    expect(parseConsumerIndexMonth(202701)).toBeUndefined()
  })
})

describe('rental period start date ceiling', () => {
  const now = new Date(2026, 10, 30, 13, 0)
  // As the date picker stores it
  const date = (year: number, month: number, day: number) =>
    `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(
      2,
      '0',
    )}`

  const consumerIndex = (...months: Date[]): ExternalData =>
    ({
      consumerIndex: {
        data: months.map((month) => ({
          month: new Date(
            Date.UTC(month.getFullYear(), month.getMonth(), 1),
          ).toISOString(),
          value: '100',
        })),
        date: now,
        status: 'success',
      },
    } as unknown as ExternalData)

  describe('getLatestRentalPeriodStartDate', () => {
    it('falls back to one month from today without consumer index data', () => {
      expect(getLatestRentalPeriodStartDate(undefined, now)).toEqual(
        new Date(2026, 11, 30),
      )
    })

    it('opens the whole month of the latest published index', () => {
      expect(
        getLatestRentalPeriodStartDate(
          consumerIndex(new Date(2026, 11, 1), new Date(2027, 0, 1)),
          now,
        ),
      ).toEqual(new Date(2027, 0, 31))
    })

    it('never goes below one month from today on stale index data', () => {
      expect(
        getLatestRentalPeriodStartDate(
          consumerIndex(new Date(2026, 9, 1)),
          now,
        ),
      ).toEqual(new Date(2026, 11, 30))
    })

    // A draft fetched before January was published, still open on 2 December
    it('does not open a month the stale index data lacks past one month from today', () => {
      expect(
        getLatestRentalPeriodStartDate(
          consumerIndex(new Date(2026, 10, 1), new Date(2026, 11, 1)),
          new Date(2026, 11, 2, 13, 0),
        ),
      ).toEqual(new Date(2027, 0, 2))
    })

    it('never goes beyond two months ahead', () => {
      expect(
        getLatestRentalPeriodStartDate(
          consumerIndex(new Date(2027, 5, 1)),
          now,
        ),
      ).toEqual(new Date(2027, 0, 31))
    })

    it('ignores the data of a failed index fetch', () => {
      const failed = {
        consumerIndex: {
          ...consumerIndex(new Date(2027, 0, 1)).consumerIndex,
          status: 'failure',
        },
      } as unknown as ExternalData

      expect(getLatestRentalPeriodStartDate(failed, now)).toEqual(
        new Date(2026, 11, 30),
      )
    })

    it('skips index entries without a readable month', () => {
      const index = consumerIndex(new Date(2027, 0, 1))
      const withBadEntries = {
        consumerIndex: {
          ...index.consumerIndex,
          data: [
            null,
            { value: '100' },
            { month: 202702, value: '100' },
            ...(index.consumerIndex.data as unknown[]),
          ],
        },
      } as unknown as ExternalData

      expect(getLatestRentalPeriodStartDate(withBadEntries, now)).toEqual(
        new Date(2027, 0, 31),
      )
    })
  })

  describe('isRentalPeriodStartDateTooFarAhead', () => {
    it('allows January once its index is published', () => {
      const externalData = consumerIndex(new Date(2027, 0, 1))
      expect(
        isRentalPeriodStartDateTooFarAhead(
          date(2027, 0, 20),
          externalData,
          now,
        ),
      ).toBe(false)
    })

    it('rejects a start date past the latest published index month', () => {
      const externalData = consumerIndex(new Date(2027, 0, 1))
      expect(
        isRentalPeriodStartDateTooFarAhead(date(2027, 1, 1), externalData, now),
      ).toBe(true)
    })

    it('allows past start dates', () => {
      expect(
        isRentalPeriodStartDateTooFarAhead(date(2025, 0, 1), undefined, now),
      ).toBe(false)
    })

    it('ignores a missing start date', () => {
      expect(
        isRentalPeriodStartDateTooFarAhead(undefined, undefined, now),
      ).toBe(false)
    })

    // new Date() reads these too, some as a later day, so letting them
    // through would skip the check
    it.each([
      '12/20/2027',
      '2026-012',
      '2027-01-20T00:00:00.000Z',
      '2027-02-30',
      'not-a-date',
    ])('rejects a start date that is not yyyy-MM-dd (%s)', (startDate) => {
      expect(
        isRentalPeriodStartDateTooFarAhead(startDate, undefined, now),
      ).toBe(true)
    })
  })

  describe('isRentalPeriodStartDateBeyondCeiling', () => {
    it('allows anything up to the end of two months ahead', () => {
      expect(isRentalPeriodStartDateBeyondCeiling(date(2027, 0, 31), now)).toBe(
        false,
      )
    })

    it('rejects dates past that ceiling', () => {
      expect(isRentalPeriodStartDateBeyondCeiling(date(2027, 1, 1), now)).toBe(
        true,
      )
    })

    it.each(['12/20/2027', '2026-012'])(
      'rejects a start date that is not yyyy-MM-dd (%s)',
      (startDate) => {
        expect(isRentalPeriodStartDateBeyondCeiling(startDate, now)).toBe(true)
      },
    )
  })
})
