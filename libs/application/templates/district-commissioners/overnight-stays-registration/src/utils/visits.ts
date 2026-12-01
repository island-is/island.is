import { FormValue } from '@island.is/application/types'
import { getValueViaPath } from '@island.is/application/core'
import { OvernightStayDateRange } from '../lib/types'

const isVisit = (value: unknown): value is OvernightStayDateRange => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const { from, to } = value as Record<string, unknown>
  return typeof from === 'string' && typeof to === 'string' && from < to
}

/**
 * Returns the visits selected in the calendar, oldest first. A visit runs from
 * the check-in day to the checkout day, and the checkout day is not a night.
 * Visits are stored separately, so two guests on consecutive days stay two
 * visits.
 */
export const getVisits = (answers: FormValue): OvernightStayDateRange[] => {
  const visits = getValueViaPath<unknown>(answers, 'visits')

  return (Array.isArray(visits) ? visits : [])
    .filter(isVisit)
    .map(({ from, to }) => ({ from, to }))
    .sort(
      (first, second) =>
        first.from.localeCompare(second.from) ||
        first.to.localeCompare(second.to),
    )
}

/** Creates the stable answer key used to associate an amount with a date range. */
export const getDateRangeKey = ({ from, to }: OvernightStayDateRange): string =>
  `${from}_${to}`

/**
 * Counts how many overnight stays of a visit fall in each month, keyed by
 * zero-based month index. The checkout date is excluded, so a visit from
 * 30 July to 2 August yields two July nights and one August night.
 */
export const getVisitNightsByMonth = ({
  from,
  to,
}: OvernightStayDateRange): Map<number, number> => {
  const nightsByMonth = new Map<number, number>()
  const checkoutDate = new Date(`${to}T00:00:00Z`)
  const date = new Date(`${from}T00:00:00Z`)

  while (date < checkoutDate) {
    const monthIndex = date.getUTCMonth()
    nightsByMonth.set(monthIndex, (nightsByMonth.get(monthIndex) ?? 0) + 1)
    date.setUTCDate(date.getUTCDate() + 1)
  }

  return nightsByMonth
}

/** Sums the nights of every visit per zero-based month index. */
export const getNightsByMonth = (
  visits: OvernightStayDateRange[],
): Map<number, number> => {
  const nightsByMonth = new Map<number, number>()

  visits.forEach((visit) =>
    getVisitNightsByMonth(visit).forEach((nights, monthIndex) =>
      nightsByMonth.set(
        monthIndex,
        (nightsByMonth.get(monthIndex) ?? 0) + nights,
      ),
    ),
  )

  return nightsByMonth
}

export const getNumberOfNights = (visits: OvernightStayDateRange[]): number =>
  [...getNightsByMonth(visits).values()].reduce(
    (total, nights) => total + nights,
    0,
  )

const pad = (value: number) => String(value).padStart(2, '0')

/**
 * Returns the part of a visit that falls in a month. `to` keeps its meaning as
 * the checkout day: a visit continuing into the next month ends on the first
 * day of that month, so every range's nights are `to - from`.
 */
export const getVisitPartInMonth = (
  visit: OvernightStayDateRange,
  monthIndex: number,
): OvernightStayDateRange | undefined => {
  const year = Number(visit.from.slice(0, 4))
  const monthStart = `${year}-${pad(monthIndex + 1)}-01`
  const nextMonthStart =
    monthIndex === 11
      ? `${year + 1}-01-01`
      : `${year}-${pad(monthIndex + 2)}-01`
  const from = visit.from > monthStart ? visit.from : monthStart
  const to = visit.to < nextMonthStart ? visit.to : nextMonthStart

  return from < to ? { from, to } : undefined
}

/** Formats an ISO date range for display using Icelandic day-month-year order. */
export const formatDateRange = ({
  from,
  to,
}: OvernightStayDateRange): string => {
  const formatDate = (date: string) => {
    const [year, month, day] = date.split('-')
    return `${day}.${month}.${year}`
  }

  return `${formatDate(from)} - ${formatDate(to)}`
}

/**
 * Returns the months (zero-based) that have at least one night, with their
 * number of nights, in calendar order.
 */
export const getMonthsWithNights = (
  visits: OvernightStayDateRange[],
): Array<{ monthIndex: number; numberOfNights: number }> => {
  const nightsByMonth = getNightsByMonth(visits)

  return Array.from({ length: 12 }, (_, monthIndex) => ({
    monthIndex,
    numberOfNights: nightsByMonth.get(monthIndex) ?? 0,
  })).filter(({ numberOfNights }) => numberOfNights > 0)
}

/**
 * Returns the pairs of consecutive months `[n, n + 1]` that a visit's nights
 * span, without duplicates. Months are taken from the nights, so a checkout on
 * the 1st does not count as crossing into that month.
 */
export const getMonthBoundaryPairs = (
  visits: OvernightStayDateRange[],
): Array<[number, number]> => {
  const pairs = new Map<string, [number, number]>()

  for (const visit of visits) {
    const nightMonths = [...getVisitNightsByMonth(visit).keys()]
    const fromMonth = Math.min(...nightMonths)
    const toMonth = Math.max(...nightMonths)

    for (let monthIndex = fromMonth; monthIndex < toMonth; monthIndex++) {
      pairs.set(`${monthIndex}-${monthIndex + 1}`, [monthIndex, monthIndex + 1])
    }
  }

  return [...pairs.values()]
}
