import { Application, FormValue } from '@island.is/application/types'
import { getValueViaPath } from '@island.is/application/core'
import { Amounts, OvernightStaySubmission, PricingMethod } from '../lib/types'
import {
  hasNoOvernightStays,
  hasActiveAdvertisement,
  getAdvertisementUrls,
} from './answers'
import {
  getVisits,
  getDateRangeKey,
  getNightsByMonth,
  getVisitPartInMonth,
} from './visits'
import {
  parseAmount,
  splitVisitAmountByMonth,
  getMonthlyRentalIncome,
  getMissingAmountKeys,
} from './pricing'

/** Maps application answers to the month-grouped API submission payload. */
export const buildSubmissionPayload = (
  application: Application,
): OvernightStaySubmission => {
  const { answers } = application
  // A year declared as having no overnight stays must never report nights or
  // rental income, even when dates and prices from an earlier edit are still
  // stored: the calendar and pricing screens are only hidden by `condition`,
  // which leaves their answers behind.
  const visits = hasNoOvernightStays(answers) ? [] : getVisits(answers)
  const pricingMethod =
    getValueViaPath<PricingMethod>(answers, 'pricing.method') ?? 'monthly'
  const monthlyAmounts =
    getValueViaPath<Amounts>(answers, 'pricing.monthlyAmounts') ?? {}
  const perVisitAmounts =
    getValueViaPath<Amounts>(answers, 'pricing.perVisitAmounts') ?? {}
  const nightsByMonth = getNightsByMonth(visits)

  const nights = Array.from({ length: 12 }).flatMap((_, monthIndex) => {
    const numberOfNights = nightsByMonth.get(monthIndex) ?? 0

    if (numberOfNights === 0) {
      return []
    }

    const dateRanges = visits.flatMap((visit) => {
      const monthPart = getVisitPartInMonth(visit, monthIndex)

      if (!monthPart) {
        return []
      }

      // A stay through the night of 31 December checks out on 1 January,
      // which is outside the reporting year. It is sent ending on 31
      // December; `numberOfNights` still counts that night.
      const part = monthPart.to.endsWith('-01-01')
        ? {
            ...monthPart,
            to: `${Number(monthPart.to.slice(0, 4)) - 1}-12-31`,
          }
        : monthPart

      if (pricingMethod === 'monthly') {
        return [part]
      }

      const amount = splitVisitAmountByMonth(
        visit,
        parseAmount(perVisitAmounts[getDateRangeKey(visit)]),
      ).get(monthIndex)

      return [amount === undefined ? part : { ...part, amount }]
    })

    return [
      {
        month: monthIndex + 1,
        dateRanges,
        numberOfNights,
        rentalIncome: getMonthlyRentalIncome({
          monthIndex,
          pricingMethod,
          monthlyAmounts,
          perVisitAmounts,
          visitRanges: visits,
        }),
      },
    ]
  })

  const advertisementUrls = getAdvertisementUrls(answers)

  return {
    homeLodgingId: getValueViaPath<string>(answers, 'homeLodgingId') ?? '',
    year: Number(getValueViaPath<string>(answers, 'year')),
    advertisementUrls,
    hasActiveAdvertisement: hasActiveAdvertisement(answers),
    nights,
    comments: getValueViaPath<string>(answers, 'comments') || undefined,
  }
}

export type SubmissionIssue =
  | 'noVisits'
  | 'visitsOutsideYear'
  | 'missingAmounts'

/**
 * Returns what keeps the answers from being submitted, or `undefined`. The
 * form blocks every case, but a submit must not trust the client, and the
 * schema cannot check them because it validates one request's keys at a time.
 *
 * A year with no stays must be declared explicitly. Otherwise every visit has
 * to lie within the reporting year; 1 January of the next year is allowed as a
 * checkout day, since the night of 31 December ends there. Every month with
 * nights, or every visit when pricing by visit, needs an amount; zero is an
 * amount, a missing or empty one would be sent as 0 kr.
 */
export const getSubmissionIssue = (
  answers: FormValue,
): SubmissionIssue | undefined => {
  if (hasNoOvernightStays(answers)) {
    return undefined
  }

  const visits = getVisits(answers)

  if (visits.length === 0) {
    return 'noVisits'
  }

  const year = Number(getValueViaPath<string>(answers, 'year'))
  const firstDay = `${year}-01-01`
  const lastCheckoutDay = `${year + 1}-01-01`

  if (
    !visits.every(({ from, to }) => from >= firstDay && to <= lastCheckoutDay)
  ) {
    return 'visitsOutsideYear'
  }

  const missingAmountKeys = getMissingAmountKeys({
    pricingMethod:
      getValueViaPath<PricingMethod>(answers, 'pricing.method') ?? 'monthly',
    monthlyAmounts:
      getValueViaPath<Amounts>(answers, 'pricing.monthlyAmounts') ?? {},
    perVisitAmounts:
      getValueViaPath<Amounts>(answers, 'pricing.perVisitAmounts') ?? {},
    visits,
  })

  return missingAmountKeys.length > 0 ? 'missingAmounts' : undefined
}
