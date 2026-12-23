import addDays from 'date-fns/addDays'
import addYears from 'date-fns/addYears'
import max from 'date-fns/max'
import startOfDay from 'date-fns/startOfDay'

/** Must match `EXTENSION_DAYS_BEFORE_EXPIRY` in `@island.is/auth-api-lib`. */
export const EXTENSION_DAYS_BEFORE_EXPIRY = 14

export type ScopeExpiry = 'valid' | 'expiring' | 'expired'

/** `validTo` is the start of the last day a scope is valid. */
export const getScopeExpiry = (
  validTo?: string | Date | null,
  now = new Date(),
): ScopeExpiry => {
  if (!validTo) {
    return 'valid'
  }
  const today = startOfDay(now)
  const date = new Date(validTo)
  if (date < today) {
    return 'expired'
  }
  return date < addDays(today, EXTENSION_DAYS_BEFORE_EXPIRY + 1)
    ? 'expiring'
    : 'valid'
}

export const isExtendable = (validTo?: string | Date | null) =>
  getScopeExpiry(validTo) !== 'valid'

/**
 * - `expired`: every scope has run out.
 * - `expiring`: nothing outlasts the window, so the whole delegation ends soon.
 * - `partlyExpiring` / `partlyExpired`: some scopes end soon or have ended, others go on.
 */
export type GroupExpiry =
  | 'valid'
  | 'expiring'
  | 'expired'
  | 'partlyExpiring'
  | 'partlyExpired'

export const getGroupExpiry = (
  scopes: Array<{ validTo?: string | Date | null }>,
): GroupExpiry => {
  const states = scopes.map((scope) => getScopeExpiry(scope.validTo))
  if (states.length === 0 || states.every((state) => state === 'valid')) {
    return 'valid'
  }
  if (states.every((state) => state === 'expired')) {
    return 'expired'
  }
  if (!states.includes('valid')) {
    return 'expiring'
  }
  return states.includes('expiring') ? 'partlyExpiring' : 'partlyExpired'
}

/** One year on from whichever is later: today or when the scope runs out. */
export const defaultExtendedValidTo = (validTo?: string | Date | null) =>
  addYears(
    max([startOfDay(new Date()), validTo ? new Date(validTo) : new Date(0)]),
    1,
  )
