import { getValueViaPath } from '@island.is/application/core'
import { ExternalData } from '@island.is/application/types'
import { CurrentAddress } from './types'

export const formatAddress = (
  street?: string | null,
  postalCode?: string | null,
  city?: string | null,
): string =>
  [street, `${postalCode ?? ''} ${city ?? ''}`.trim()]
    .filter(Boolean)
    .join(', ')

export const getLegalDomicileAddress = (externalData: ExternalData): string => {
  const address = getValueViaPath<CurrentAddress>(
    externalData,
    'identity.data.address',
  )
  if (!address?.streetAddress) {
    return ''
  }
  return formatAddress(address.streetAddress, address.postalCode, address.city)
}

export const hasDeliverableLegalDomicile = (
  externalData: ExternalData,
): boolean => {
  const address = getValueViaPath<CurrentAddress>(
    externalData,
    'identity.data.address',
  )
  return !!address?.streetAddress && !!address?.postalCode
}
