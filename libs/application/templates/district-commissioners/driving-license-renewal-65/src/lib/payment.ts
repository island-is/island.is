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

/**
 * What the applicant pays: the 65+ renewal, plus the delivery fee when the
 * license is sent by post. Same as the driving-license template's getCodes for
 * a 65+ renewal.
 */
export const getChargeItems = ({
  answers,
}: Pick<Application, 'answers'>): BasicChargeItem[] => [
  { code: CHARGE_ITEM_CODES.RENEWAL_65 },
  ...(isSentByPost(answers) ? [{ code: CHARGE_ITEM_CODES.DELIVERY_FEE }] : []),
]

/**
 * The total of the charge items, priced from the payment catalog fetched in
 * prerequisites (the real one, or the mock one in dev). Shown on the overview,
 * so it must stay in step with getChargeItems.
 */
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
