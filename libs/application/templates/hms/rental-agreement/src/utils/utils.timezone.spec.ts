/**
 * @jest-environment ./jest.behind-utc.environment.js
 */
import { ExternalData } from '@island.is/application/types'
import {
  getLatestRentalPeriodStartDate,
  isRentalPeriodStartDateBeyondCeiling,
  isRentalPeriodStartDateTooFarAhead,
  parseConsumerIndexMonth,
} from './utils'

// The server stores index months as UTC instants and start dates as
// yyyy-MM-dd. In UTC, local and UTC readings agree, so these cases only
// fail west of UTC.
const now = new Date('2026-11-30T13:00:00.000Z')
const januaryIndex = ({
  consumerIndex: {
    data: [{ month: '2027-01-01T00:00:00.000Z', value: '100' }],
    date: now,
    status: 'success',
  },
} as unknown) as ExternalData

describe('rental period start date west of UTC', () => {
  it('runs where a UTC midnight is still the previous day', () => {
    expect(new Date('2027-01-01T00:00:00.000Z').getMonth()).toBe(11)
  })

  it('reads an index month from the stored UTC instant, not the local one', () => {
    expect(parseConsumerIndexMonth('2027-01-01T00:00:00.000Z')).toEqual(
      new Date(2027, 0, 1),
    )
  })

  it('opens the whole month of the latest stored index month', () => {
    expect(getLatestRentalPeriodStartDate(januaryIndex, now)).toEqual(
      new Date(2027, 0, 31),
    )
  })

  it('reads a stored yyyy-MM-dd start date as a calendar day', () => {
    expect(
      isRentalPeriodStartDateTooFarAhead('2027-01-31', januaryIndex, now),
    ).toBe(false)
    expect(
      isRentalPeriodStartDateTooFarAhead('2027-02-01', januaryIndex, now),
    ).toBe(true)
    expect(isRentalPeriodStartDateBeyondCeiling('2027-01-31', now)).toBe(false)
    expect(isRentalPeriodStartDateBeyondCeiling('2027-02-01', now)).toBe(true)
  })
})
