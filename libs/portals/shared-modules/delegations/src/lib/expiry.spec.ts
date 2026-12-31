import addDays from 'date-fns/addDays'
import addYears from 'date-fns/addYears'
import startOfDay from 'date-fns/startOfDay'

import {
  EXTENSION_DAYS_BEFORE_EXPIRY,
  defaultExtendedValidTo,
  getGroupExpiry,
  getScopeExpiry,
} from './expiry'

const today = startOfDay(new Date())
const inDays = (days: number) => addDays(today, days)

describe('getScopeExpiry', () => {
  it.each([
    ['no end date', null, 'valid'],
    ['the last valid day is today', inDays(0), 'expiring'],
    [
      'the last valid day is the last day of the window',
      inDays(EXTENSION_DAYS_BEFORE_EXPIRY),
      'expiring',
    ],
    [
      'it outlasts the window',
      inDays(EXTENSION_DAYS_BEFORE_EXPIRY + 1),
      'valid',
    ],
    ['the last valid day was yesterday', inDays(-1), 'expired'],
  ])('%s', (_, validTo, expected) => {
    expect(getScopeExpiry(validTo)).toEqual(expected)
  })
})

describe('getGroupExpiry', () => {
  const scope = (days: number) => ({ validTo: inDays(days).toISOString() })

  it.each([
    ['every scope outlasts the window', [scope(60), scope(90)], 'valid'],
    ['every scope ends soon', [scope(2), scope(5)], 'expiring'],
    ['some ended and the rest end soon', [scope(-3), scope(5)], 'expiring'],
    ['every scope has ended', [scope(-3), scope(-1)], 'expired'],
    ['one ends soon, one goes on', [scope(5), scope(90)], 'partlyExpiring'],
    ['one has ended, one goes on', [scope(-5), scope(90)], 'partlyExpired'],
  ])('%s', (_, scopes, expected) => {
    expect(getGroupExpiry(scopes)).toEqual(expected)
  })
})

describe('defaultExtendedValidTo', () => {
  it('extends a scope that has not ended by a year from its end', () => {
    expect(defaultExtendedValidTo(inDays(5))).toEqual(addYears(inDays(5), 1))
  })

  it('extends an ended scope by a year from today', () => {
    expect(defaultExtendedValidTo(inDays(-5))).toEqual(addYears(today, 1))
  })
})
