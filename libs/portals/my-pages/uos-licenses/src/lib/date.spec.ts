import { formatCalendarDate } from './date'

describe('formatCalendarDate', () => {
  it('formats the short form from the calendar day', () => {
    expect(formatCalendarDate('2026-10-26T00:00:00.000Z', 'is')).toBe(
      '26.10.2026',
    )
  })

  it('keeps years below 100', () => {
    expect(formatCalendarDate('0001-01-01T00:00:00.000Z', 'is')).toBe(
      '01.01.0001',
    )
    expect(formatCalendarDate('0001-01-01T00:00:00.000Z', 'is', 'long')).toBe(
      '1. janúar 1',
    )
  })

  it('formats the long form in UTC', () => {
    expect(formatCalendarDate('2026-10-26T00:00:00.000Z', 'is', 'long')).toBe(
      '26. október 2026',
    )
    expect(formatCalendarDate('2011-12-30T00:00:00.000Z', 'en', 'long')).toBe(
      'December 30, 2011',
    )
  })
})
