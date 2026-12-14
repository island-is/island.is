import { createApplication } from '@island.is/application/testing'
import {
  clearAmounts,
  clearAmountsForInput,
  getBlankPerVisitAmountKeys,
  getClearedPricing,
  getMissingAmountKeys,
  getMonthlyAmountsFromVisits,
  getNegativePerVisitAmountKeys,
  getStaleAmountKeys,
  parseAmount,
  splitVisitAmountByMonth,
} from './pricing'
import { buildSubmissionPayload } from './submission'
import { getDateRangeKey } from './visits'

describe('pricing', () => {
  it('parses whole-króna answers in every stored and formatted shape', () => {
    // Canonical shape: `decimalScale={0}` makes the inputs emit integer strings.
    expect(parseAmount('175000')).toBe(175000)
    expect(parseAmount(175000)).toBe(175000)
    // A dot is always thousand grouping, never a decimal separator.
    expect(parseAmount('10.500')).toBe(10500)
    expect(parseAmount('175.000')).toBe(175000)
    expect(parseAmount('175.000 kr.')).toBe(175000)
    expect(parseAmount('1.234.567')).toBe(1234567)
    expect(parseAmount('')).toBe(0)
    expect(parseAmount(undefined)).toBe(0)
  })

  it('round-trips converted monthly amounts through the amount inputs', () => {
    const visit = { from: '2026-08-01', to: '2026-08-03' }
    const monthlyAmounts = getMonthlyAmountsFromVisits({
      perVisitAmounts: { [getDateRangeKey(visit)]: '175000' },
      visitRanges: [visit],
    })

    // Pricing writes `String(amount)` back as the input answer, so what the
    // conversion produces has to survive being parsed again unchanged.
    expect(monthlyAmounts).toEqual({ month7: 175000 })
    expect(parseAmount(String(monthlyAmounts.month7))).toBe(175000)
  })

  it('identifies negative per-visit amounts before monthly conversion', () => {
    const negativeVisit = { from: '2026-07-01', to: '2026-07-02' }
    const positiveVisit = { from: '2026-07-10', to: '2026-07-11' }

    expect(
      getNegativePerVisitAmountKeys({
        perVisitAmounts: {
          [getDateRangeKey(negativeVisit)]: '-100',
          [getDateRangeKey(positiveVisit)]: '200',
        },
        visitRanges: [negativeVisit, positiveVisit],
      }),
    ).toEqual([getDateRangeKey(negativeVisit)])
  })

  it('splits a cross-month visit amount proportionally by nights', () => {
    const visit = { from: '2026-07-30', to: '2026-08-02' }
    const application = createApplication({
      answers: {
        year: '2026',
        homeLodgingId: 'HG-00004822',
        visits: [visit],
        pricing: {
          method: 'perVisit',
          monthlyAmounts: {},
          perVisitAmounts: {
            [getDateRangeKey(visit)]: '175.000 kr.',
          },
        },
      },
    })

    expect(buildSubmissionPayload(application).nights).toEqual([
      {
        month: 7,
        dateRanges: [
          {
            // The July part ends where the August part starts, so `to` is
            // the checkout day in both.
            from: '2026-07-30',
            to: '2026-08-01',
            amount: 116667,
          },
        ],
        numberOfNights: 2,
        rentalIncome: 116667,
      },
      {
        month: 8,
        dateRanges: [
          {
            from: '2026-08-01',
            to: '2026-08-02',
            amount: 58333,
          },
        ],
        numberOfNights: 1,
        rentalIncome: 58333,
      },
    ])
  })

  it('keeps the rounding remainder so monthly shares add back up to the visit amount', () => {
    const visit = { from: '2026-07-30', to: '2026-08-02' }

    expect([...splitVisitAmountByMonth(visit, 175000).entries()]).toEqual([
      [6, 116667],
      [7, 58333],
    ])
    expect(
      getMonthlyAmountsFromVisits({
        perVisitAmounts: { [getDateRangeKey(visit)]: '175.000 kr.' },
        visitRanges: [visit],
      }),
    ).toEqual({ month6: 116667, month7: 58333 })
  })

  it('folds per-visit amounts in the same month into a single monthly total', () => {
    const firstVisit = { from: '2026-08-01', to: '2026-08-02' }
    const secondVisit = { from: '2026-08-10', to: '2026-08-11' }

    expect(
      getMonthlyAmountsFromVisits({
        perVisitAmounts: {
          [getDateRangeKey(firstVisit)]: '100.000 kr.',
          [getDateRangeKey(secondVisit)]: '150.000 kr.',
        },
        visitRanges: [firstVisit, secondVisit],
      }),
    ).toEqual({ month7: 250000 })
  })

  it('finds amounts that no longer belong to a shown month or visit', () => {
    const visit = { from: '2026-07-10', to: '2026-07-12' }

    expect(
      getStaleAmountKeys({
        monthlyAmounts: { month6: '100', month7: '200' },
        perVisitAmounts: {
          [getDateRangeKey(visit)]: '100',
          '2026-09-01_2026-09-03': '300',
        },
        visits: [visit],
      }),
    ).toEqual([
      'pricing.monthlyAmounts.month7',
      'pricing.perVisitAmounts.2026-09-01_2026-09-03',
    ])
  })

  it('treats every amount as stale when there are no visits', () => {
    expect(
      getStaleAmountKeys({
        monthlyAmounts: { month6: '100' },
        perVisitAmounts: {},
        visits: [],
      }),
    ).toEqual(['pricing.monthlyAmounts.month6'])
  })

  it('finds visits without an amount only when another visit has one', () => {
    const first = { from: '2026-07-10', to: '2026-07-12' }
    const second = { from: '2026-07-20', to: '2026-07-22' }
    const visitRanges = [first, second]

    expect(
      getBlankPerVisitAmountKeys({
        perVisitAmounts: { [getDateRangeKey(first)]: '1000' },
        visitRanges,
      }),
    ).toEqual([getDateRangeKey(second)])
    expect(
      getBlankPerVisitAmountKeys({
        perVisitAmounts: {
          [getDateRangeKey(first)]: '1000',
          [getDateRangeKey(second)]: '  ',
        },
        visitRanges,
      }),
    ).toEqual([getDateRangeKey(second)])
    // A zero is an amount the applicant entered, not a blank.
    expect(
      getBlankPerVisitAmountKeys({
        perVisitAmounts: {
          [getDateRangeKey(first)]: '0',
          [getDateRangeKey(second)]: '1000',
        },
        visitRanges,
      }),
    ).toEqual([])
    // Nothing entered at all: nothing would be lost by converting.
    expect(
      getBlankPerVisitAmountKeys({ perVisitAmounts: {}, visitRanges }),
    ).toEqual([])
  })

  it('clears every amount so that saving replaces the stored ones', () => {
    expect(clearAmounts({ month6: '1000', month7: 0 })).toEqual({
      month6: null,
      month7: null,
    })
    expect(clearAmounts({})).toEqual({})
  })

  it('empties the amounts shown on screen so that they still need a value', () => {
    expect(
      clearAmountsForInput({ month2: '500', month6: '1000' }, [
        'month6',
        'month7',
      ]),
    ).toEqual({ month2: null, month6: '', month7: '' })
  })

  it('clears both stored amount maps and resets the method', () => {
    expect(
      getClearedPricing({
        pricing: {
          method: 'perVisit',
          monthlyAmounts: { month6: '1000' },
          perVisitAmounts: { '2026-07-30_2026-08-02': '3000' },
        },
      }),
    ).toEqual({
      method: 'monthly',
      monthlyAmounts: { month6: null },
      perVisitAmounts: { '2026-07-30_2026-08-02': null },
    })
    expect(getClearedPricing({})).toEqual({
      method: 'monthly',
      monthlyAmounts: {},
      perVisitAmounts: {},
    })
  })

  describe('getMissingAmountKeys', () => {
    const visits = [{ from: '2026-07-30', to: '2026-08-02' }]
    const visitKey = getDateRangeKey(visits[0])

    it('requires an amount for every month with nights', () => {
      expect(
        getMissingAmountKeys({
          pricingMethod: 'monthly',
          monthlyAmounts: { month6: '0', month7: null, month2: '' },
          perVisitAmounts: {},
          visits,
        }),
      ).toEqual(['month7'])
      expect(
        getMissingAmountKeys({
          pricingMethod: 'monthly',
          monthlyAmounts: {},
          perVisitAmounts: {},
          visits,
        }),
      ).toEqual(['month6', 'month7'])
    })

    it('requires an amount for every visit when pricing by visit', () => {
      expect(
        getMissingAmountKeys({
          pricingMethod: 'perVisit',
          monthlyAmounts: {},
          perVisitAmounts: { [visitKey]: '  ' },
          visits,
        }),
      ).toEqual([visitKey])
      expect(
        getMissingAmountKeys({
          pricingMethod: 'perVisit',
          monthlyAmounts: {},
          perVisitAmounts: { [visitKey]: 0 },
          visits,
        }),
      ).toEqual([])
    })
  })
})
