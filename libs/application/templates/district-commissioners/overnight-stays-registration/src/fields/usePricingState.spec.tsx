import { act, renderHook } from '@testing-library/react'
import { PropsWithChildren } from 'react'
import { IntlProvider } from 'react-intl'
import {
  FieldValues,
  FormProvider,
  useForm,
  UseFormReturn,
} from 'react-hook-form'
import { usePricingState } from './usePricingState'

const visit = { from: '2026-07-30', to: '2026-08-02' }
const visitKey = `${visit.from}_${visit.to}`

const setup = (values: Record<string, unknown>) => {
  let form: UseFormReturn<FieldValues> | undefined
  const unregister = jest.fn()
  const Wrapper = ({ children }: PropsWithChildren) => {
    const methods = useForm<FieldValues>({
      defaultValues: { year: '2026', visits: [visit], ...values },
    })
    form = methods
    // Spy on unregister: without rendered inputs react-hook-form keeps the
    // default values, so the call itself is what the hook is responsible for.
    methods.unregister = unregister
    return (
      <IntlProvider locale="is" onError={() => undefined}>
        <FormProvider {...methods}>{children}</FormProvider>
      </IntlProvider>
    )
  }

  const { result } = renderHook(() => usePricingState(), { wrapper: Wrapper })

  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  return { result, unregister, form: () => form! }
}

describe('usePricingState', () => {
  it('derives the months, boundary pairs and method from the form', () => {
    const { result } = setup({ pricing: { method: 'perVisit' } })

    expect(result.current.year).toBe(2026)
    expect(result.current.pricingMethod).toBe('perVisit')
    expect(result.current.noOvernightStays).toBe(false)
    expect(result.current.selectedMonths).toEqual([
      { monthIndex: 6, numberOfNights: 2 },
      { monthIndex: 7, numberOfNights: 1 },
    ])
    expect(result.current.monthBoundaryPairs).toEqual([[6, 7]])
    expect([...result.current.monthsCrossingBoundaries]).toEqual([6, 7])
  })

  it('defaults to monthly pricing and reports no stays when declared', () => {
    const { result } = setup({ noOvernightStays: ['true'] })

    expect(result.current.pricingMethod).toBe('monthly')
    expect(result.current.noOvernightStays).toBe(true)
  })

  it('unregisters amounts that no longer have a month or visit on screen', () => {
    const { unregister } = setup({
      pricing: {
        method: 'monthly',
        monthlyAmounts: { month2: '500', month6: '1000' },
        perVisitAmounts: { '2026-01-01_2026-01-03': '300' },
      },
    })

    expect(unregister).toHaveBeenCalledWith([
      'pricing.monthlyAmounts.month2',
      'pricing.perVisitAmounts.2026-01-01_2026-01-03',
    ])
  })

  it('does not unregister anything while every amount is still shown', () => {
    const { unregister } = setup({
      pricing: {
        method: 'monthly',
        monthlyAmounts: { month6: '1000', month7: '500' },
      },
    })

    expect(unregister).not.toHaveBeenCalled()
  })

  it('empties cleared amounts whose month or visit is shown again', () => {
    const { form } = setup({
      pricing: {
        method: 'monthly',
        monthlyAmounts: { month6: null, month7: '500' },
        perVisitAmounts: { [visitKey]: null },
      },
    })

    // Shown months need an amount again; the inactive method's map is left.
    expect(form().getValues('pricing.monthlyAmounts')).toEqual({
      month6: '',
      month7: '500',
    })
    expect(form().getValues('pricing.perVisitAmounts')).toEqual({
      [visitKey]: null,
    })
  })

  it('clears the amounts when switching to per-visit pricing', () => {
    const { result, form } = setup({
      pricing: { method: 'monthly', monthlyAmounts: { month6: '1000' } },
    })

    expect(result.current.hasMonthlyAmounts).toBe(true)

    act(() => result.current.changePricingMethod('perVisit'))

    expect(form().getValues('pricing.method')).toBe('perVisit')
    // Cleared, not `{}`, so that saving replaces the stored amounts.
    expect(form().getValues('pricing.monthlyAmounts')).toEqual({
      month6: null,
    })
    // The visit's input is shown, so it starts empty and needs an amount.
    expect(form().getValues('pricing.perVisitAmounts')).toEqual({
      [visitKey]: '',
    })
    expect(result.current.pricingMethod).toBe('perVisit')
    expect(result.current.hasMonthlyAmounts).toBe(false)
  })

  it('converts per-visit amounts to monthly amounts split by nights', () => {
    const { result, form } = setup({
      pricing: {
        method: 'perVisit',
        perVisitAmounts: { [visitKey]: '3000' },
      },
    })

    expect(result.current.hasPerVisitAmounts).toBe(true)

    act(() => result.current.convertVisitsToMonthlyAmounts())

    expect(form().getValues('pricing.method')).toBe('monthly')
    expect(form().getValues('pricing.monthlyAmounts')).toEqual({
      month6: '2000',
      month7: '1000',
    })
    expect(form().getValues('pricing.perVisitAmounts')).toEqual({
      [visitKey]: null,
    })
    // Nothing is left to convert, so the pre-fill notice goes away.
    expect(result.current.hasPerVisitAmounts).toBe(false)
  })

  it('does not convert while a per-visit amount is negative', () => {
    const { result, form } = setup({
      pricing: {
        method: 'perVisit',
        perVisitAmounts: { [visitKey]: '-5' },
      },
    })

    act(() => result.current.convertVisitsToMonthlyAmounts())

    expect(form().getValues('pricing.method')).toBe('perVisit')
    expect(form().getValues('pricing.perVisitAmounts')).toEqual({
      [visitKey]: '-5',
    })
  })

  it('does not convert while some visits have an amount and others do not', () => {
    const other = { from: '2026-07-20', to: '2026-07-22' }
    const { result, form } = setup({
      visits: [visit, other],
      pricing: {
        method: 'perVisit',
        perVisitAmounts: { [visitKey]: '3000' },
      },
    })

    act(() => result.current.convertVisitsToMonthlyAmounts())

    expect(form().getValues('pricing.method')).toBe('perVisit')
    expect(form().getValues('pricing.perVisitAmounts')).toEqual({
      [visitKey]: '3000',
    })
  })

  it('switches to monthly pricing when no visit has an amount yet', () => {
    const other = { from: '2026-07-20', to: '2026-07-22' }
    const { result, form } = setup({
      visits: [visit, other],
      pricing: { method: 'perVisit', perVisitAmounts: {} },
    })

    act(() => result.current.changePricingMethod('monthly'))

    expect(form().getValues('pricing.method')).toBe('monthly')
  })

  it('shows the per-visit inputs when a conversion from monthly is blocked', () => {
    const other = { from: '2026-07-20', to: '2026-07-22' }
    // Per-visit amounts left over in monthly mode, with a visit added since.
    const { result, form } = setup({
      visits: [visit, other],
      pricing: {
        method: 'monthly',
        monthlyAmounts: { month6: '1000' },
        perVisitAmounts: { [visitKey]: '3000' },
      },
    })

    expect(result.current.hasPerVisitAmounts).toBe(true)

    act(() => result.current.convertVisitsToMonthlyAmounts())

    expect(form().getValues('pricing.method')).toBe('perVisit')
    expect(form().getValues('pricing.perVisitAmounts')).toEqual({
      [visitKey]: '3000',
    })
    expect(form().getValues('pricing.monthlyAmounts')).toEqual({
      month6: '1000',
    })
  })
})
