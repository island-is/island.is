import { FetchError as NodeFetchError } from 'node-fetch'
import { ChargeFjsV2ClientService } from '@island.is/clients/charge-fjs-v2'
import { FetchError } from '@island.is/clients/middlewares'
import type { Logger } from '@island.is/logging'
import { PaymentCatalogService } from './api-domains-payment.service'
import {
  SYSLUMADUR_NATIONAL_ID as NEW,
  SYSLUMENN_NATIONAL_ID as OLD,
} from './performingOrganization'

const OTHER = '0000000000'

const catalog = (codes: string[], priceAmount = 100) => ({
  item: codes.map((chargeItemCode) => ({
    performingOrgID: 'from FJS',
    chargeType: 'AY1',
    chargeItemCode,
    chargeItemName: chargeItemCode,
    priceAmount,
  })),
})

const timeout = () => new NodeFetchError('network timeout', 'request-timeout')

// What the client throws when FJS answers without an item list
const noItemList = () => new TypeError("reading 'map' of undefined")

const httpError = (status: number) =>
  Object.assign(Object.create(FetchError.prototype), {
    name: 'FetchError',
    message: `HTTP ${status}`,
    status,
  }) as FetchError

type Answer = ReturnType<typeof catalog> | Error

const setup = (answers: Record<string, Answer>) => {
  const getCatalogByPerformingOrg = jest.fn(
    async ({ performingOrgID }: { performingOrgID: string }) => {
      const answer = answers[performingOrgID]
      if (answer instanceof Error) {
        throw answer
      }
      return answer
    },
  )
  const warn = jest.fn()
  const service = new PaymentCatalogService(
    { getCatalogByPerformingOrg } as unknown as ChargeFjsV2ClientService,
    { warn } as unknown as Logger,
  )
  return { service, getCatalogByPerformingOrg, warn }
}

const usedOrganizations = (items: { performingOrgID: string }[]) => [
  ...new Set(items.map((item) => item.performingOrgID)),
]

describe('PaymentCatalogService', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2027-01-01T00:00:00Z') })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('only uses the old national id before the merger', async () => {
    jest.setSystemTime(new Date('2026-12-31T23:59:59.999Z'))
    const { service, getCatalogByPerformingOrg } = setup({
      [OLD]: catalog(['A']),
      [NEW]: catalog(['A']),
    })

    expect(usedOrganizations(await service.getCatalog(OLD))).toEqual([OLD])
    expect(getCatalogByPerformingOrg).toHaveBeenCalledTimes(1)
  })

  it('does not affect other institutions', async () => {
    const { service, getCatalogByPerformingOrg } = setup({
      [OTHER]: catalog(['A']),
    })

    expect(usedOrganizations(await service.getCatalog(OTHER))).toEqual([OTHER])
    expect(getCatalogByPerformingOrg).toHaveBeenCalledTimes(1)
  })

  it('uses the new catalog and its prices when it has every item', async () => {
    const { service, warn } = setup({
      [OLD]: catalog(['A', 'B'], 100),
      [NEW]: catalog(['B', 'A', 'C'], 200),
    })

    const items = await service.getCatalog(OLD)

    expect(items).toHaveLength(3)
    expect(usedOrganizations(items)).toEqual([NEW])
    expect(items.every((item) => item.priceAmount === 200)).toBe(true)
    expect(warn).not.toHaveBeenCalled()
  })

  it.each<[string, Answer]>([
    ['is empty', catalog([])],
    ['is missing an item', catalog(['A'])],
    ['is not found', httpError(404)],
    ['answers with an error', httpError(500)],
    ['has no item list', noItemList()],
  ])('falls back to the old catalog when the new one %s', async (_, answer) => {
    const { service, warn } = setup({
      [OLD]: catalog(['A', 'B']),
      [NEW]: answer,
    })

    const items = await service.getCatalog(OLD)

    expect(items).toHaveLength(2)
    expect(usedOrganizations(items)).toEqual([OLD])
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it.each<[string, Answer]>([
    ['is empty', catalog([])],
    ['answers with an error', httpError(500)],
    ['times out', timeout()],
    ['has no item list', noItemList()],
  ])('uses the new catalog when the old one %s', async (_, answer) => {
    const { service } = setup({ [OLD]: answer, [NEW]: catalog(['A']) })

    expect(usedOrganizations(await service.getCatalog(OLD))).toEqual([NEW])
  })

  it.each([timeout(), ...[408, 429, 502, 503, 504].map(httpError)])(
    'does not fall back when the new catalog fails with "$message"',
    async (error) => {
      const { service } = setup({ [OLD]: catalog(['A']), [NEW]: error })

      await expect(service.getCatalog(OLD)).rejects.toBe(error)
    },
  )

  it('throws the error of the old catalog when neither can be used', async () => {
    const error = httpError(400)
    const { service } = setup({ [OLD]: error, [NEW]: catalog([]) })

    await expect(service.getCatalog(OLD)).rejects.toBe(error)
  })
})
