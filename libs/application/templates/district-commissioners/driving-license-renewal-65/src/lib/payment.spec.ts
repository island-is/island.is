import { ExternalData } from '@island.is/application/types'
import { CHARGE_ITEM_CODES, Pickup } from './constants'
import { getChargeItems, getTotalPrice } from './payment'

const byPost = { delivery: { deliveryMethod: Pickup.POST } }
const atDistrict = { delivery: { deliveryMethod: Pickup.DISTRICT } }

const catalog = ({
  payment: {
    data: [
      { chargeItemCode: CHARGE_ITEM_CODES.RENEWAL_65, priceAmount: 8000 },
      { chargeItemCode: CHARGE_ITEM_CODES.DELIVERY_FEE, priceAmount: 1500 },
      { chargeItemCode: 'AY110', priceAmount: 99999 },
    ],
    date: new Date(),
    status: 'success',
  },
} as unknown) as ExternalData

describe('getChargeItems', () => {
  it('charges the renewal and the delivery fee when sent by post', () => {
    expect(getChargeItems({ answers: byPost })).toEqual([
      { code: 'AY113' },
      { code: 'AY145' },
    ])
  })

  it('charges only the renewal when picked up', () => {
    expect(getChargeItems({ answers: atDistrict })).toEqual([{ code: 'AY113' }])
  })
})

describe('getTotalPrice', () => {
  it('adds up the catalog prices of the charge items', () => {
    expect(getTotalPrice(byPost, catalog)).toBe(9500)
    expect(getTotalPrice(atDistrict, catalog)).toBe(8000)
  })

  it('is 0 without a catalog', () => {
    expect(getTotalPrice(byPost, {})).toBe(0)
  })
})
