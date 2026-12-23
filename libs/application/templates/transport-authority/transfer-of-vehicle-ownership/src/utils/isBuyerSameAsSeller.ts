import { getValueViaPath } from '@island.is/application/core'
import { Application } from '@island.is/application/types'

const digits = (value: unknown) =>
  (typeof value === 'string' ? value : '').replace(/\D/g, '')

export const getSellerNationalId = (
  application: Pick<Application, 'answers' | 'externalData'>,
): string =>
  digits(
    getValueViaPath<unknown>(application.answers, 'seller.nationalId') ||
      getValueViaPath<unknown>(
        application.externalData,
        'identity.data.nationalId',
      ),
  )

export const isBuyerSameAsSeller = (
  application: Pick<Application, 'answers' | 'externalData'>,
  buyerNationalId: unknown,
): boolean => {
  const buyer = digits(buyerNationalId)
  return buyer.length > 0 && buyer === getSellerNationalId(application)
}
