import { mapBeneficiaryPayment } from './farmers.types'

describe('mapBeneficiaryPayment', () => {
  it('marks a payment as blocked when paymentStop is "Já", in any case', () => {
    expect(mapBeneficiaryPayment({ paymentStop: 'Já' }).blocked).toBe(true)
    expect(mapBeneficiaryPayment({ paymentStop: 'JÁ' }).blocked).toBe(true)
  })

  it('marks a payment as not blocked for any other paymentStop', () => {
    expect(mapBeneficiaryPayment({ paymentStop: 'Nei' }).blocked).toBe(false)
  })

  it('marks a payment as operating when operating is "Í rekstri", in any case', () => {
    expect(mapBeneficiaryPayment({ operating: 'Í rekstri' }).operating).toBe(
      true,
    )
    expect(mapBeneficiaryPayment({ operating: 'í REKSTRI' }).operating).toBe(
      true,
    )
  })

  it('marks a payment as not operating for any other operating value', () => {
    expect(
      mapBeneficiaryPayment({ operating: 'Ekki í rekstri' }).operating,
    ).toBe(false)
  })

  it('leaves blocked and operating undefined when the API omits them', () => {
    const result = mapBeneficiaryPayment({})
    expect(result.blocked).toBeUndefined()
    expect(result.operating).toBeUndefined()
  })

  it('keeps the other fields and drops paymentStop', () => {
    expect(
      mapBeneficiaryPayment({
        paymentCategoryId: 3,
        paymentCategory: 'Beingreiðslur',
        share: '50',
        paymentStop: 'Nei',
        operating: 'Í rekstri',
        from: new Date('2026-01-01'),
        to: new Date('2026-12-31'),
      }),
    ).toEqual({
      paymentCategoryId: 3,
      paymentCategory: 'Beingreiðslur',
      share: '50',
      blocked: false,
      operating: true,
      from: new Date('2026-01-01'),
      to: new Date('2026-12-31'),
    })
  })
})
