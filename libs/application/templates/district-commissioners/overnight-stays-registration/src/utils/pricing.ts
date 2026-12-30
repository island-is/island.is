import { FormValue } from '@island.is/application/types'
import { getValueViaPath } from '@island.is/application/core'
import { Amounts, OvernightStayDateRange, PricingMethod } from '../lib/types'
import {
  getDateRangeKey,
  getMonthsWithNights,
  getVisitNightsByMonth,
} from './visits'

/**
 * Converts a currency answer to a finite numeric amount.
 *
 * Rental income is registered in whole krónur: both amount inputs use
 * `decimalScale={0}`, so an answer is always an integer numeric string
 * ("175000"). A dot can therefore only be Icelandic thousand grouping, which
 * keeps formatted values such as "175.000 kr." unambiguous.
 */
export const parseAmount = (
  value: string | number | null | undefined,
): number => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0
  }

  if (!value) {
    return 0
  }

  return Number(value.replace(/[^\d-]/g, '')) || 0
}

/**
 * Distributes a visit amount across the months it spans, proportionally to the
 * number of nights in each month. The rounding remainder is added to the first
 * month so the monthly shares always add back up to the entered amount.
 */
export const splitVisitAmountByMonth = (
  range: OvernightStayDateRange,
  amount: number,
): Map<number, number> => {
  const nightsByMonth = getVisitNightsByMonth(range)
  const monthIndices = [...nightsByMonth.keys()].sort(
    (first, second) => first - second,
  )
  const totalNights = monthIndices.reduce(
    (total, monthIndex) => total + (nightsByMonth.get(monthIndex) ?? 0),
    0,
  )
  const shares = new Map<number, number>()

  if (totalNights === 0) {
    return shares
  }

  const allocated = monthIndices.reduce((total, monthIndex) => {
    const share = Math.floor(
      (amount * (nightsByMonth.get(monthIndex) ?? 0)) / totalNights,
    )
    shares.set(monthIndex, share)

    return total + share
  }, 0)

  const firstMonthIndex = monthIndices[0]
  shares.set(
    firstMonthIndex,
    (shares.get(firstMonthIndex) ?? 0) + (amount - allocated),
  )

  return shares
}

/**
 * Returns the rental income attributed to a month. Per-visit amounts covering
 * more than one month are split proportionally by nights, matching the split
 * applicants are asked to make by hand when entering monthly totals.
 */
export const getMonthlyRentalIncome = ({
  monthIndex,
  pricingMethod,
  monthlyAmounts,
  perVisitAmounts,
  visitRanges,
}: {
  monthIndex: number
  pricingMethod: PricingMethod
  monthlyAmounts: Amounts
  perVisitAmounts: Amounts
  visitRanges: OvernightStayDateRange[]
}): number =>
  pricingMethod === 'monthly'
    ? parseAmount(monthlyAmounts[`month${monthIndex}`])
    : visitRanges.reduce((total, range) => {
        const amount = parseAmount(perVisitAmounts[getDateRangeKey(range)])

        return (
          total +
          (amount
            ? splitVisitAmountByMonth(range, amount).get(monthIndex) ?? 0
            : 0)
        )
      }, 0)

/**
 * Folds per-visit amounts down into monthly totals so they can prefill the
 * monthly inputs. The fold is deliberately one-way: monthly totals carry no
 * information about the individual visits behind them.
 */
export const getMonthlyAmountsFromVisits = ({
  perVisitAmounts,
  visitRanges,
}: {
  perVisitAmounts: Amounts
  visitRanges: OvernightStayDateRange[]
}): Record<string, number> =>
  visitRanges.reduce<Record<string, number>>((monthlyAmounts, range) => {
    const amount = parseAmount(perVisitAmounts[getDateRangeKey(range)])

    if (!amount) {
      return monthlyAmounts
    }

    splitVisitAmountByMonth(range, amount).forEach((share, monthIndex) => {
      const key = `month${monthIndex}`
      monthlyAmounts[key] = (monthlyAmounts[key] ?? 0) + share
    })

    return monthlyAmounts
  }, {})

/** Returns the selected visit keys whose rental income is negative. */
export const getNegativePerVisitAmountKeys = ({
  perVisitAmounts,
  visitRanges,
}: {
  perVisitAmounts: Amounts
  visitRanges: OvernightStayDateRange[]
}): string[] =>
  visitRanges.flatMap((range) => {
    const key = getDateRangeKey(range)

    return parseAmount(perVisitAmounts[key]) < 0 ? [key] : []
  })

/**
 * Returns the form field paths of amounts that no longer belong to a month or
 * visit shown on screen. Such an amount can never be edited but would still
 * fail validation, so it has to be unregistered.
 */
export const getStaleAmountKeys = ({
  monthlyAmounts,
  perVisitAmounts,
  visits,
}: {
  monthlyAmounts: Amounts
  perVisitAmounts: Amounts
  visits: OvernightStayDateRange[]
}): string[] => {
  const monthlyKeys = getMonthsWithNights(visits).map(
    ({ monthIndex }) => `month${monthIndex}`,
  )
  const perVisitKeys = visits.map(getDateRangeKey)

  return [
    ...Object.keys(monthlyAmounts)
      .filter((key) => !monthlyKeys.includes(key))
      .map((key) => `pricing.monthlyAmounts.${key}`),
    ...Object.keys(perVisitAmounts)
      .filter((key) => !perVisitKeys.includes(key))
      .map((key) => `pricing.perVisitAmounts.${key}`),
  ]
}

/** True when no amount is entered: missing, cleared (`null`) or left empty. */
export const isBlankAmount = (value: string | number | null | undefined) =>
  value === undefined ||
  value === null ||
  (typeof value === 'string' && value.trim() === '')

/**
 * Returns the selected visit keys that have no amount, but only when at least
 * one other visit has one. Converting such a mix would silently drop the
 * blank visits from the monthly totals; when no visit has an amount there is
 * nothing to lose.
 */
export const getBlankPerVisitAmountKeys = ({
  perVisitAmounts,
  visitRanges,
}: {
  perVisitAmounts: Amounts
  visitRanges: OvernightStayDateRange[]
}): string[] => {
  const keys = visitRanges.map(getDateRangeKey)
  const blankKeys = keys.filter((key) => isBlankAmount(perVisitAmounts[key]))

  return blankKeys.length < keys.length ? blankKeys : []
}

/**
 * Returns the amounts with every value cleared. Answers deep-merge on the
 * server and in the form shell, so saving `{}` would keep the stored amounts;
 * a value per key replaces them. `null` is used rather than `''`: the schema
 * accepts it, so a cleared amount whose month or visit is later removed from
 * the calendar cannot fail validation where no field is left to fix it.
 */
export const clearAmounts = (amounts: Amounts): Record<string, null> =>
  Object.fromEntries(Object.keys(amounts).map((key) => [key, null]))

/**
 * Returns `amounts` cleared, with `''` for each key in `shownKeys`. A shown
 * amount input must start empty rather than `null`: the schema accepts `null`,
 * so an input left untouched would otherwise pass without an amount.
 */
export const clearAmountsForInput = (
  amounts: Amounts,
  shownKeys: string[],
): Amounts => ({
  ...clearAmounts(amounts),
  ...Object.fromEntries(shownKeys.map((key) => [key, ''])),
})

/**
 * Returns `pricing` reset to monthly with every stored amount cleared, so that
 * saving it replaces the amounts of an earlier year or edit (see
 * `clearAmounts()`).
 */
export const getClearedPricing = (answers: FormValue) => ({
  method: 'monthly',
  monthlyAmounts: clearAmounts(
    getValueViaPath<Amounts>(answers, 'pricing.monthlyAmounts') ?? {},
  ),
  perVisitAmounts: clearAmounts(
    getValueViaPath<Amounts>(answers, 'pricing.perVisitAmounts') ?? {},
  ),
})

/**
 * Returns the keys of the active pricing method that need an amount but have
 * none: every month with nights, or every visit.
 */
export const getMissingAmountKeys = ({
  pricingMethod,
  monthlyAmounts,
  perVisitAmounts,
  visits,
}: {
  pricingMethod: PricingMethod
  monthlyAmounts: Amounts
  perVisitAmounts: Amounts
  visits: OvernightStayDateRange[]
}): string[] =>
  pricingMethod === 'monthly'
    ? getMonthsWithNights(visits)
        .map(({ monthIndex }) => `month${monthIndex}`)
        .filter((key) => isBlankAmount(monthlyAmounts[key]))
    : visits
        .map(getDateRangeKey)
        .filter((key) => isBlankAmount(perVisitAmounts[key]))
