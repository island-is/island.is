import { ExternalData } from '@island.is/application/types'
import { hasDeliverableLegalDomicile } from './address'

const withAddress = (address: object): ExternalData => ({
  identity: { data: { address }, date: new Date(), status: 'success' },
})

describe('hasDeliverableLegalDomicile', () => {
  it('accepts an address with a street address and a postal code', () => {
    expect(
      hasDeliverableLegalDomicile(
        withAddress({
          streetAddress: 'Laugavegur 1',
          postalCode: '101',
          city: 'Reykjavík',
        }),
      ),
    ).toBe(true)
  })

  it.each([
    ['no street address', { postalCode: '101', city: 'Reykjavík' }],
    ['no postal code', { streetAddress: 'Laugavegur 1', city: 'Reykjavík' }],
  ])('rejects an address with %s', (_, address) => {
    expect(hasDeliverableLegalDomicile(withAddress(address))).toBe(false)
  })
})
