import { IntlService } from '@island.is/cms-translations'
import type { IdentityDocument } from '@island.is/clients/passports'
import { m } from '../messages'
import { ExpiryStatus } from '../licenceService.type'
import { IdentityDocumentMapper } from './identityDocumentMapper'
import { PassportMapper } from './passportMapper'

const formatMessage = (
  descriptor: { defaultMessage?: string },
  values?: Record<string, unknown>,
) =>
  Object.entries(values ?? {}).reduce(
    (message, [key, value]) => message.replace(`{${key}}`, String(value)),
    descriptor.defaultMessage ?? '',
  )

const intlService = {
  useIntl: jest.fn().mockResolvedValue({ formatMessage }),
} as unknown as IntlService

const baseDocument: IdentityDocument = {
  number: '1234567',
  subType: 'A',
  status: 'ISSUED',
  expirationDate: new Date('2030-01-01'),
}

describe.each([
  {
    name: 'PassportMapper',
    mapper: new PassportMapper(intlService),
    renewUrl: m.applyPassportUrl.defaultMessage,
  },
  {
    name: 'IdentityDocumentMapper',
    mapper: new IdentityDocumentMapper(intlService),
    renewUrl: m.identityDocumentApplyUrl.defaultMessage,
  },
])('$name expiry notice and renew link', ({ mapper, renewUrl }) => {
  const map = async (flags: Partial<IdentityDocument>) => {
    const [license] = await mapper.parsePayload([{ ...baseDocument, ...flags }])
    const metadata = license.payload.metadata

    return {
      alert: metadata?.alert,
      expiryStatus: metadata?.expiryStatus,
      hasRenewLink: !!metadata?.links?.some((link) => link.value === renewUrl),
    }
  }

  it('shows the 6 month notice and the renew link when less than 6 months remain', async () => {
    const result = await map({
      expiresWithinNoticeTime: true,
      expiresWithinRenewalTime: true,
    })

    expect(result.alert?.title).toBe('Rennur út innan 6 mánaða')
    expect(result.expiryStatus).toBe(ExpiryStatus.EXPIRING)
    expect(result.hasRenewLink).toBe(true)
  })

  it('shows the renew link without the notice when 6 to 9 months remain', async () => {
    const result = await map({
      expiresWithinNoticeTime: false,
      expiresWithinRenewalTime: true,
    })

    expect(result.alert).toBeUndefined()
    expect(result.expiryStatus).toBe(ExpiryStatus.ACTIVE)
    expect(result.hasRenewLink).toBe(true)
  })

  it('shows neither the notice nor the renew link when more than 9 months remain', async () => {
    const result = await map({
      expiresWithinNoticeTime: false,
      expiresWithinRenewalTime: false,
    })

    expect(result.alert).toBeUndefined()
    expect(result.expiryStatus).toBe(ExpiryStatus.ACTIVE)
    expect(result.hasRenewLink).toBe(false)
  })
})
