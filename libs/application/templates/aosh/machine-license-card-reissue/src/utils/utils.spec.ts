import { ExternalData, FormValue } from '@island.is/application/types'
import { AddressDeliveryType } from './constants'
import { getLegalDomicileAddress, hasDeliverableLegalDomicile } from './address'
import {
  getApplicantOverviewItems,
  getCardDeliveryOverviewItems,
} from './getOverviewItems'

const createExternalData = (
  address?: Record<string, string | null>,
): ExternalData =>
  ({
    identity: {
      data: { address },
      date: new Date(),
      status: 'success',
    },
  } as unknown as ExternalData)

describe('getLegalDomicileAddress', () => {
  it('returns street, postal code and city', () => {
    const externalData = createExternalData({
      streetAddress: 'Laugavegur 1',
      postalCode: '101',
      city: 'Reykjavík',
    })
    expect(getLegalDomicileAddress(externalData)).toBe(
      'Laugavegur 1, 101 Reykjavík',
    )
  })

  it('handles null postal code and city from the registry', () => {
    const externalData = createExternalData({
      streetAddress: 'Laugavegur 1',
      postalCode: null,
      city: null,
    })
    expect(getLegalDomicileAddress(externalData)).toBe('Laugavegur 1')
  })

  it('returns empty string when there is no street address', () => {
    const externalData = createExternalData({
      postalCode: '101',
      city: 'Reykjavík',
    })
    expect(getLegalDomicileAddress(externalData)).toBe('')
  })
})

describe('hasDeliverableLegalDomicile', () => {
  it('is true when the registry has a street address and postal code', () => {
    const externalData = createExternalData({
      streetAddress: 'Laugavegur 1',
      postalCode: '101',
      city: 'Reykjavík',
    })
    expect(hasDeliverableLegalDomicile(externalData)).toBe(true)
  })

  it('is false when the postal code is missing', () => {
    const externalData = createExternalData({
      streetAddress: 'Laugavegur 1',
      postalCode: null,
      city: 'Reykjavík',
    })
    expect(hasDeliverableLegalDomicile(externalData)).toBe(false)
  })

  it('is false when the street address is missing', () => {
    const externalData = createExternalData({
      postalCode: '101',
      city: 'Reykjavík',
    })
    expect(hasDeliverableLegalDomicile(externalData)).toBe(false)
  })
})

describe('getApplicantOverviewItems', () => {
  it('maps applicant answers into overview values', () => {
    const answers: FormValue = {
      applicant: {
        name: 'Jón Jónsson',
        nationalId: '0101302989',
        address: 'Laugavegur 1',
        postalCode: '101',
        city: 'Reykjavík',
        email: 'jon@example.com',
        phoneNumber: '+3545555555',
      },
    }
    const [item] = getApplicantOverviewItems(answers)
    const values = (item.valueText as Array<{ values: { value: string } }>).map(
      (v) => v.values.value,
    )
    expect(values).toEqual([
      'Jón Jónsson',
      '010130-2989',
      'Laugavegur 1, 101 Reykjavík',
      'jon@example.com',
      '+354 555 5555',
    ])
  })

  it('formats a phone number from another country', () => {
    const [item] = getApplicantOverviewItems({
      applicant: { phoneNumber: '+4512345678' },
    })
    const phone = (item.valueText as Array<{ values: { value: string } }>)[4]
    expect(phone.values.value).toBe('+45 12345678')
  })
})

describe('getCardDeliveryOverviewItems', () => {
  const externalData = createExternalData({
    streetAddress: 'Laugavegur 1',
    postalCode: '101',
    city: 'Reykjavík',
  })

  it('shows the legal domicile when delivering to current address', () => {
    const answers: FormValue = {
      cardDelivery: { type: AddressDeliveryType.CURRENT },
    }
    const [item] = getCardDeliveryOverviewItems(answers, externalData)
    expect(item.valueText).toMatchObject({
      values: { value: 'Laugavegur 1, 101 Reykjavík' },
    })
  })

  it('shows the other address and recipient when delivering elsewhere', () => {
    const answers: FormValue = {
      cardDelivery: {
        type: AddressDeliveryType.OTHER,
        address: 'Skólavörðustígur 2',
        postalCode: '101',
        recipient: 'Anna Jónsdóttir',
      },
    }
    const [item] = getCardDeliveryOverviewItems(answers, externalData)
    expect(item.valueText).toEqual([
      expect.objectContaining({
        values: { value: 'Skólavörðustígur 2, 101' },
      }),
      expect.objectContaining({ values: { value: 'Anna Jónsdóttir' } }),
    ])
  })

  it('omits the recipient line when no recipient is given', () => {
    const answers: FormValue = {
      cardDelivery: {
        type: AddressDeliveryType.OTHER,
        address: 'Skólavörðustígur 2',
        postalCode: '101',
      },
    }
    const [item] = getCardDeliveryOverviewItems(answers, externalData)
    expect(item.valueText).toHaveLength(1)
  })

  it('ignores leftover other address values when switched back to current', () => {
    // FormValue does not allow null, but SelectController stores null at runtime
    const answers = {
      cardDelivery: {
        type: AddressDeliveryType.CURRENT,
        address: 'Skólavörðustígur 2',
        postalCode: null,
        recipient: 'Anna Jónsdóttir',
      },
    } as unknown as FormValue
    const [item] = getCardDeliveryOverviewItems(answers, externalData)
    expect(item.valueText).toMatchObject({
      values: { value: 'Laugavegur 1, 101 Reykjavík' },
    })
  })
})
