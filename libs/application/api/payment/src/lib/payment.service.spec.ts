import { InstitutionNationalIds } from '@island.is/application/types'
import { createCurrentUser } from '@island.is/testing/fixtures'
import { FetchError } from '@island.is/clients/middlewares'
import { PaymentService } from './payment.service'
import { SYSLUMADUR_NATIONAL_ID } from './performingOrganization'

const OLD = InstitutionNationalIds.SYSLUMENN
const NEW = SYSLUMADUR_NATIONAL_ID
const BEFORE = new Date('2026-12-31T23:59:59Z')
const AFTER = new Date('2027-01-01T00:00:00Z')

// FJS answered with an HTTP error
const fjsError = (status: number) =>
  Object.assign(Object.create(FetchError.prototype), {
    message: `Request failed with status code ${status}`,
    status,
  }) as FetchError

const item = (performingOrgID: string, chargeItemCode: string) => ({
  performingOrgID,
  chargeType: 'AY1',
  chargeItemCode,
  chargeItemName: chargeItemCode,
  priceAmount: 1000,
})

describe('PaymentService', () => {
  const getCatalogByPerformingOrg = jest.fn()
  const createPaymentUrl = jest.fn()
  const createPayment = jest.fn()
  const logger = { warn: jest.fn(), info: jest.fn(), error: jest.fn() }

  const service = new PaymentService(
    {
      findOne: jest.fn().mockResolvedValue(null),
      create: createPayment,
      update: jest.fn(),
    } as never,
    { paymentApiCallbackUrl: 'http://localhost' } as never,
    { getCatalogByPerformingOrg } as never,
    { audit: jest.fn() } as never,
    {} as never,
    logger as never,
    { paymentFlowControllerCreatePaymentUrl: createPaymentUrl } as never,
  )

  const mockCatalogs = (catalogs: Record<string, string[] | Error>) =>
    getCatalogByPerformingOrg.mockImplementation(
      async ({ performingOrgID }: { performingOrgID: string }) => {
        const catalog = catalogs[performingOrgID] ?? []
        if (catalog instanceof Error) {
          throw catalog
        }
        return { item: catalog.map((code) => item(performingOrgID, code)) }
      },
    )

  const requestedIds = () =>
    getCatalogByPerformingOrg.mock.calls.map(
      ([{ performingOrgID }]) => performingOrgID,
    )

  const createCharge = async (
    organizationId: string,
    codes: string[] = ['AY101'],
  ) => {
    await service.createCharge(
      createCurrentUser(),
      organizationId,
      codes.map((code) => ({ code })),
      'application-id',
      undefined,
    )
    return {
      flow: createPaymentUrl.mock.calls[0][0].createPaymentFlowInput
        .organisationId,
      payment:
        createPayment.mock.calls[0][0].definition.performingOrganizationID,
    }
  }

  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers()
    jest.spyOn(service, 'getReturnUrls' as never).mockResolvedValue({
      returnUrl: '',
      cancelUrl: '',
      invoiceUrl: '',
    } as never)
    createPayment.mockResolvedValue({ id: 'payment-id', reload: jest.fn() })
    createPaymentUrl.mockResolvedValue({
      id: 'flow-id',
      urls: { is: 'http://is', en: 'http://en' },
    })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('before the district commissioners merge', () => {
    beforeEach(() => jest.setSystemTime(BEFORE))

    it('only uses the old national id, even if the new one has a catalog', async () => {
      mockCatalogs({ [OLD]: ['AY101'], [NEW]: ['AY101'] })

      expect(await service.getCatalog(OLD)).toEqual([item(OLD, 'AY101')])
      expect(await createCharge(OLD)).toEqual({ flow: OLD, payment: OLD })
      expect(new Set(requestedIds())).toEqual(new Set([OLD]))
    })
  })

  describe('after the district commissioners merge', () => {
    beforeEach(() => jest.setSystemTime(AFTER))

    it('uses the new national id', async () => {
      mockCatalogs({ [NEW]: ['AY101'] })

      expect(await service.getCatalog(OLD)).toEqual([item(NEW, 'AY101')])
      expect(await createCharge(OLD)).toEqual({ flow: NEW, payment: NEW })
      expect(logger.warn).not.toHaveBeenCalled()
    })

    it.each([
      ['has an empty catalog', []],
      ['is not found in FJS', fjsError(404)],
      ['has no item list', new TypeError("reading 'map' of undefined")],
    ])('falls back to the old one if the new one %s', async (_, catalog) => {
      mockCatalogs({ [OLD]: ['AY101'], [NEW]: catalog })

      expect(await service.getCatalog(OLD)).toEqual([item(OLD, 'AY101')])
      expect(await createCharge(OLD)).toEqual({ flow: OLD, payment: OLD })
      expect(logger.warn).toHaveBeenCalledTimes(2)
    })

    it('falls back if the new one only has some of the charge items', async () => {
      mockCatalogs({ [OLD]: ['AY101', 'AY102'], [NEW]: ['AY101'] })

      expect(await createCharge(OLD, ['AY101', 'AY102'])).toEqual({
        flow: OLD,
        payment: OLD,
      })
    })

    it('fails rather than charge for only some of the charge items', async () => {
      mockCatalogs({ [OLD]: ['AY102'], [NEW]: ['AY101'] })

      await expect(createCharge(OLD, ['AY101', 'AY102'])).rejects.toThrow(
        `Charge items are missing from the FJS catalog of ${OLD}`,
      )
      expect(createPayment).not.toHaveBeenCalled()
      expect(createPaymentUrl).not.toHaveBeenCalled()
    })

    it('shows a price for charge items that have not moved yet', async () => {
      mockCatalogs({ [OLD]: ['AY101', 'AY102'], [NEW]: ['AY101'] })

      expect(await service.getCatalog(OLD)).toEqual([
        item(NEW, 'AY101'),
        item(OLD, 'AY102'),
      ])
    })

    it('shows the new catalog if the old one is gone', async () => {
      mockCatalogs({ [OLD]: fjsError(400), [NEW]: ['AY101'] })

      expect(await service.getCatalog(OLD)).toEqual([item(NEW, 'AY101')])
      expect(logger.warn).not.toHaveBeenCalled()
    })

    it('fails to show the catalog if neither can be fetched', async () => {
      const newError = fjsError(404)
      mockCatalogs({ [OLD]: fjsError(400), [NEW]: newError })

      await expect(service.getCatalog(OLD)).rejects.toBe(newError)
    })

    it('fails to show the catalog if the old one is empty and the new one fails', async () => {
      const newError = fjsError(500)
      mockCatalogs({ [OLD]: [], [NEW]: newError })

      await expect(service.getCatalog(OLD)).rejects.toBe(newError)
    })

    it.each([
      ['a timeout', new Error('network timeout')],
      ['a gateway error', fjsError(504)],
      ['a rate limit', fjsError(429)],
    ])('does not fall back on %s', async (_, error) => {
      mockCatalogs({ [OLD]: ['AY101'], [NEW]: error })

      await expect(service.getCatalog(OLD)).rejects.toBe(error)
      await expect(createCharge(OLD)).rejects.toBe(error)
      expect(createPayment).not.toHaveBeenCalled()
      expect(logger.warn).not.toHaveBeenCalled()
    })

    it('shows the new catalog if the old one times out', async () => {
      mockCatalogs({ [OLD]: new Error('network timeout'), [NEW]: ['AY101'] })

      expect(await service.getCatalog(OLD)).toEqual([item(NEW, 'AY101')])
    })

    it('fails to show the catalog if the new one is empty and the old one times out', async () => {
      const timeout = new Error('network timeout')
      mockCatalogs({ [OLD]: timeout, [NEW]: [] })

      await expect(service.getCatalog(OLD)).rejects.toBe(timeout)
    })

    it('fails if neither has the charge item', async () => {
      mockCatalogs({})

      await expect(createCharge(OLD)).rejects.toThrow(
        'Bad chargeItems or empty catalog',
      )
    })

    it('does not affect other institutions', async () => {
      const other = InstitutionNationalIds.SAMGONGUSTOFA
      mockCatalogs({ [other]: ['SA101'] })

      expect(await createCharge(other, ['SA101'])).toEqual({
        flow: other,
        payment: other,
      })
      expect(requestedIds()).toEqual([other])
    })
  })
})
