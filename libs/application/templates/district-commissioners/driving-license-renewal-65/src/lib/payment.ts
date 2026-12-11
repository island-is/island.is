import { getValueViaPath } from '@island.is/application/core'
import {
  Application,
  BasicChargeItem,
  ExternalData,
  FormValue,
  PaymentCatalogItem,
} from '@island.is/application/types'
import { CHARGE_ITEM_CODES, Pickup } from './constants'

const isSentByPost = (answers: FormValue) =>
  getValueViaPath(answers, 'delivery.deliveryMethod') === Pickup.POST

// The renewal, plus the delivery fee when sent by post.
export const getChargeItems = ({
  answers,
}: Pick<Application, 'answers'>): BasicChargeItem[] => [
  { code: CHARGE_ITEM_CODES.RENEWAL_65 },
  ...(isSentByPost(answers) ? [{ code: CHARGE_ITEM_CODES.DELIVERY_FEE }] : []),
]

// Shown on the overview: must match getChargeItems.
export const getTotalPrice = (
  answers: FormValue,
  externalData: ExternalData,
) => {
  const catalog =
    getValueViaPath<PaymentCatalogItem[]>(externalData, 'payment.data') ?? []

  return getChargeItems({ answers }).reduce(
    (total, { code }) =>
      total +
      (catalog.find((item) => item.chargeItemCode === code)?.priceAmount ?? 0),
    0,
  )
}
