import { useEffect } from 'react'
import { useFormContext } from 'react-hook-form'
import { useLocale } from '@island.is/localization'
import { applicationMessages as m } from '../lib/messages'
import { Amounts, PricingMethod } from '../lib/types'
import {
  clearAmounts,
  clearAmountsForInput,
  getBlankPerVisitAmountKeys,
  getDateRangeKey,
  getMonthBoundaryPairs,
  getMonthlyAmountsFromVisits,
  getMissingAmountKeys,
  getMonthsWithNights,
  getNegativePerVisitAmountKeys,
  getStaleAmountKeys,
  getVisits,
  hasNoOvernightStays,
  parseAmount,
} from '../utils'

const hasPositiveAmount = (amounts: Amounts) =>
  Object.values(amounts).some((amount) => parseAmount(amount) > 0)

/**
 * Reads the visits and amounts the pricing screen works on from the form, and
 * provides the actions that change the pricing method or convert amounts.
 */
export const usePricingState = () => {
  const { formatMessage } = useLocale()
  const { clearErrors, setError, setValue, unregister, watch } =
    useFormContext()

  const selectedVisits = getVisits({ visits: watch('visits') })
  const selectedMonths = getMonthsWithNights(selectedVisits)
  const shownMonthKeys = selectedMonths.map(
    ({ monthIndex }) => `month${monthIndex}`,
  )
  const monthBoundaryPairs = getMonthBoundaryPairs(selectedVisits)
  const monthsCrossingBoundaries = new Set(
    monthBoundaryPairs.flatMap((pair) => pair),
  )
  const pricingMethod =
    (watch('pricing.method') as PricingMethod | undefined) ?? 'monthly'
  const noOvernightStays = hasNoOvernightStays({
    noOvernightStays: watch('noOvernightStays'),
  })
  const year = Number(watch('year')) || new Date().getFullYear()
  const perVisitAmounts =
    (watch('pricing.perVisitAmounts') as Amounts | undefined) ?? {}
  const monthlyAmounts =
    (watch('pricing.monthlyAmounts') as Amounts | undefined) ?? {}
  const hasPerVisitAmounts = hasPositiveAmount(perVisitAmounts)
  const hasMonthlyAmounts = hasPositiveAmount(monthlyAmounts)

  const staleAmountFieldKey = getStaleAmountKeys({
    monthlyAmounts,
    perVisitAmounts,
    visits: selectedVisits,
  }).join()

  /**
   * Amounts are only required for the periods currently shown. Dropping a date range
   * from the calendar would otherwise leave behind an amount that can never be edited
   * but still fails validation.
   */
  useEffect(() => {
    if (staleAmountFieldKey.length > 0) {
      unregister(staleAmountFieldKey.split(','))
    }
  }, [staleAmountFieldKey, unregister])

  const activeAmountsName =
    pricingMethod === 'monthly' ? 'monthlyAmounts' : 'perVisitAmounts'
  const activeAmounts =
    pricingMethod === 'monthly' ? monthlyAmounts : perVisitAmounts
  const clearedShownFieldKey = getMissingAmountKeys({
    pricingMethod,
    monthlyAmounts,
    perVisitAmounts,
    visits: selectedVisits,
  })
    .filter((key) => activeAmounts[key] === null)
    .map((key) => `pricing.${activeAmountsName}.${key}`)
    .join()

  /**
   * A cleared amount (`null`, see `clearAmounts()`) whose month or visit is
   * shown again must start as an empty input. The schema accepts `null`, so
   * the input would otherwise pass without an amount; react-hook-form only
   * falls back to the input's `defaultValue` for `undefined`.
   */
  useEffect(() => {
    if (clearedShownFieldKey.length > 0) {
      clearedShownFieldKey
        .split(',')
        .forEach((name) => setValue(name, '', { shouldDirty: true }))
    }
  }, [clearedShownFieldKey, setValue])

  const setField = (name: string, value: unknown) =>
    setValue(name, value, { shouldDirty: true, shouldValidate: true })

  const clearPricingErrors = () => {
    clearErrors(['pricing.monthlyAmounts', 'pricing.perVisitAmounts'])
  }

  const convertVisitsToMonthlyAmounts = () => {
    const negativeAmountKeys = getNegativePerVisitAmountKeys({
      perVisitAmounts,
      visitRanges: selectedVisits,
    })

    const blankAmountKeys = getBlankPerVisitAmountKeys({
      perVisitAmounts,
      visitRanges: selectedVisits,
    })

    if (negativeAmountKeys.length > 0 || blankAmountKeys.length > 0) {
      // In monthly mode, such as from the pre-fill notice, the per-visit
      // inputs are not on screen. Show them, so the errors below are seen
      // instead of the conversion silently doing nothing.
      if (pricingMethod === 'monthly') {
        setField('pricing.method', 'perVisit')
      }

      negativeAmountKeys.forEach((key) => {
        setError(`pricing.perVisitAmounts.${key}`, {
          type: 'manual',
          message: formatMessage(m.pricingAmountInvalid),
        })
      })
      blankAmountKeys.forEach((key) => {
        setError(`pricing.perVisitAmounts.${key}`, {
          type: 'manual',
          message: formatMessage(m.pricingAmountRequired),
        })
      })
      return
    }

    const convertedAmounts = getMonthlyAmountsFromVisits({
      perVisitAmounts,
      visitRanges: selectedVisits,
    })
    // Write back the same integer numeric string the amount inputs produce.
    // They run with `isNumericString`, so a grouped value such as "175.000"
    // would be read back as 175.
    const convertedAmountValues = Object.fromEntries(
      Object.entries(convertedAmounts).map(([key, amount]) => [
        key,
        String(amount),
      ]),
    )

    // Cleared rather than `{}`: answers deep-merge on the server, so `{}`
    // would bring the replaced amounts back after a reload. Months shown
    // without a converted amount start empty, so they still need one.
    setField('pricing.monthlyAmounts', {
      ...clearAmountsForInput(monthlyAmounts, shownMonthKeys),
      ...convertedAmountValues,
    })
    setField('pricing.perVisitAmounts', clearAmounts(perVisitAmounts))
    setField('pricing.method', 'monthly')
    clearPricingErrors()
  }

  const startPerVisitAmounts = () => {
    setField('pricing.monthlyAmounts', clearAmounts(monthlyAmounts))
    setField(
      'pricing.perVisitAmounts',
      clearAmountsForInput(
        perVisitAmounts,
        selectedVisits.map(getDateRangeKey),
      ),
    )
    setField('pricing.method', 'perVisit')
    clearPricingErrors()
  }

  const changePricingMethod = (method: PricingMethod) => {
    if (method === 'monthly') {
      convertVisitsToMonthlyAmounts()
      return
    }

    startPerVisitAmounts()
  }

  return {
    year,
    noOvernightStays,
    pricingMethod,
    selectedVisits,
    selectedMonths,
    monthBoundaryPairs,
    monthsCrossingBoundaries,
    monthlyAmounts,
    perVisitAmounts,
    hasMonthlyAmounts,
    hasPerVisitAmounts,
    changePricingMethod,
    convertVisitsToMonthlyAmounts,
  }
}
