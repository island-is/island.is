import type { Logger } from '@island.is/logging'
import { createCurrentUser } from '@island.is/testing/fixtures'
import {
  DeliveryAddressApi,
  DocumentLossApi,
  IdentityDocumentApi,
  IdentityDocumentResponse,
  PreregistrationApi,
} from '../../gen/fetch'
import { PassportsService } from './passportsApi.service'

const NOW = new Date('2026-11-15T12:00:00Z')

const user = createCurrentUser()

const createService = (documents: IdentityDocumentResponse[]) => {
  const identityDocumentApi = {
    withMiddleware: jest.fn().mockReturnValue({
      identityDocumentGetIdentityDocument: jest
        .fn()
        .mockResolvedValue(documents),
    }),
  } as unknown as IdentityDocumentApi

  return new PassportsService(
    { error: jest.fn(), debug: jest.fn() } as unknown as Logger,
    { xRoadClient: 'test-client' } as never,
    identityDocumentApi,
    {} as PreregistrationApi,
    {} as DocumentLossApi,
    {} as DeliveryAddressApi,
  )
}

const resolve = async (expirationDate?: string) => {
  const service = createService([
    {
      number: '1234567',
      subType: 'A',
      status: 'ISSUED',
      expirationDate: expirationDate ? new Date(expirationDate) : undefined,
    },
  ])
  const documents = await service.getIdentityDocument(user)
  return documents?.[0]
}

describe('PassportsService expiry flags', () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(NOW)
  })

  afterAll(() => {
    jest.useRealTimers()
  })

  it('shows the notice and allows renewal when less than 6 months remain', async () => {
    const document = await resolve('2027-05-14T00:00:00Z')

    expect(document?.expiresWithinNoticeTime).toBe(true)
    expect(document?.expiresWithinRenewalTime).toBe(true)
  })

  it('allows renewal without the notice when 6 to 9 months remain', async () => {
    // Just over 6 months and just under 9 months from NOW
    const lowerEdge = await resolve('2027-05-16T00:00:00Z')
    const upperEdge = await resolve('2027-08-14T00:00:00Z')

    expect(lowerEdge?.expiresWithinNoticeTime).toBe(false)
    expect(lowerEdge?.expiresWithinRenewalTime).toBe(true)
    expect(upperEdge?.expiresWithinNoticeTime).toBe(false)
    expect(upperEdge?.expiresWithinRenewalTime).toBe(true)
  })

  it('neither shows the notice nor allows renewal when more than 9 months remain', async () => {
    const document = await resolve('2027-08-16T00:00:00Z')

    expect(document?.expiresWithinNoticeTime).toBe(false)
    expect(document?.expiresWithinRenewalTime).toBe(false)
  })

  it('leaves both flags undefined when the document has no expiration date', async () => {
    const document = await resolve()

    expect(document?.expiresWithinNoticeTime).toBeUndefined()
    expect(document?.expiresWithinRenewalTime).toBeUndefined()
  })
})
