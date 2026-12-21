import { getValueViaPath } from '@island.is/application/core'
import { Application } from '@island.is/application/types'

const digits = (value: string | undefined) => (value ?? '').replace(/\D/g, '')

export const getSellerNationalId = (
  application: Pick<Application, 'answers' | 'externalData'>,
): string =>
  digits(
    getValueViaPath<string>(application.answers, 'seller.nationalId') ||
      getValueViaPath<string>(
        application.externalData,
        'identity.data.nationalId',
      ),
  )

export const isBuyerSameAsSeller = (
  application: Pick<Application, 'answers' | 'externalData'>,
  buyerNationalId: string | undefined,
): boolean => {
  const buyer = digits(buyerNationalId)
  return buyer.length > 0 && buyer === getSellerNationalId(application)
}
