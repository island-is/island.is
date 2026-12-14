import { User } from '@island.is/auth-nest-tools'
import {
  DrivingLicenseApi,
  PenaltyPointsClientService,
} from '@island.is/clients/driving-license'
import { SmartSolutionsApi } from '@island.is/clients/smartsolutions'
import { FeatureFlagService } from '@island.is/nest/feature-flags'

import { DrivingLicenseClient } from './drivingLicenseClient.service'

const noDeprivationResponse = {
  dateFrom: null,
  dateTo: null,
  licenseLost: false,
  deprivationName: null,
  deprivationType: null,
  licenseExpired: false,
  retakeLicense: false,
}

const activeDeprivationResponse = () => {
  const dateTo = new Date()
  dateTo.setFullYear(dateTo.getFullYear() + 1)

  return {
    dateFrom: new Date('2025-08-06T09:58:00'),
    dateTo,
    licenseLost: false,
    deprivationName: 'Svipting ökuréttar með sátt',
    deprivationType: 8,
    licenseExpired: true,
    retakeLicense: true,
  }
}

const createLogger = () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
})

const createUser = () =>
  ({
    nationalId: '1234567890',
    authorization: 'Bearer test-token',
  } as User)

describe('DrivingLicenseClient.getLicenses', () => {
  let drivingApi: Pick<
    DrivingLicenseApi,
    'getCurrentLicenseV5' | 'getDeprivation'
  >
  let smartApi: SmartSolutionsApi
  let featureFlagService: FeatureFlagService
  let penaltyPointsClient: Pick<
    PenaltyPointsClientService,
    'penaltyPointDetails'
  >
  let logger: ReturnType<typeof createLogger>

  const buildClient = () =>
    new DrivingLicenseClient(
      logger as never,
      drivingApi as DrivingLicenseApi,
      smartApi,
      featureFlagService,
      penaltyPointsClient as PenaltyPointsClientService,
    )

  beforeEach(() => {
    logger = createLogger()
    smartApi = {} as SmartSolutionsApi
    featureFlagService = {} as FeatureFlagService
    drivingApi = {
      getCurrentLicenseV5: jest.fn().mockResolvedValue({ name: 'Jon Jonsson' }),
      getDeprivation: jest.fn().mockResolvedValue(noDeprivationResponse),
    }
    penaltyPointsClient = {
      penaltyPointDetails: jest.fn().mockResolvedValue([]),
    }
  })

  it('computes total penalty points and active deprivation flag', async () => {
    penaltyPointsClient.penaltyPointDetails = jest
      .fn()
      .mockResolvedValue([{ points: 2 }, { points: 3 }, { points: null }])

    drivingApi.getDeprivation = jest
      .fn()
      .mockResolvedValue(activeDeprivationResponse())

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data).toHaveLength(1)
    expect(result.data[0].totalPenaltyPoints).toBe(5)
    expect(result.data[0].hasActiveDeprivation).toBe(true)
    expect(drivingApi.getDeprivation).toHaveBeenCalledWith({
      nationalId: '1234567890',
      auth: expect.objectContaining({ nationalId: '1234567890' }),
    })
  })

  it('returns hasActiveDeprivation: false for the no-deprivation response', async () => {
    drivingApi.getDeprivation = jest
      .fn()
      .mockResolvedValue(noDeprivationResponse)

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data[0].hasActiveDeprivation).toBe(false)
  })

  it('returns hasActiveDeprivation: false when the deprivation response is null', async () => {
    drivingApi.getDeprivation = jest.fn().mockResolvedValue(null)

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data[0].hasActiveDeprivation).toBe(false)
  })

  it('treats a past dateTo as inactive', async () => {
    const pastDate = new Date()
    pastDate.setFullYear(pastDate.getFullYear() - 1)

    drivingApi.getDeprivation = jest.fn().mockResolvedValue({
      dateFrom: new Date('2023-01-01'),
      dateTo: pastDate,
    })

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data[0].hasActiveDeprivation).toBe(false)
  })

  it('treats a future dateTo as active', async () => {
    const futureDate = new Date()
    futureDate.setFullYear(futureDate.getFullYear() + 1)

    drivingApi.getDeprivation = jest.fn().mockResolvedValue({
      dateFrom: new Date('2023-01-01'),
      dateTo: futureDate,
    })

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data[0].hasActiveDeprivation).toBe(true)
  })

  it('treats a started deprivation with no dateTo as active', async () => {
    drivingApi.getDeprivation = jest.fn().mockResolvedValue({
      dateFrom: new Date('2023-01-01'),
      dateTo: null,
    })

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data[0].hasActiveDeprivation).toBe(true)
  })

  it('treats a deprivation that has not started yet as inactive', async () => {
    const startsAt = new Date()
    startsAt.setFullYear(startsAt.getFullYear() + 1)

    drivingApi.getDeprivation = jest.fn().mockResolvedValue({
      dateFrom: startsAt,
      dateTo: undefined,
    })

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data[0].hasActiveDeprivation).toBe(false)
  })

  it('treats a deprivation with no dateFrom as inactive', async () => {
    const futureDate = new Date()
    futureDate.setFullYear(futureDate.getFullYear() + 1)

    drivingApi.getDeprivation = jest.fn().mockResolvedValue({
      dateFrom: null,
      dateTo: futureDate,
    })

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data[0].hasActiveDeprivation).toBe(false)
  })

  it('degrades only the penalty points field when penaltyPointDetails throws, keeping the successful deprivation field', async () => {
    penaltyPointsClient.penaltyPointDetails = jest
      .fn()
      .mockRejectedValue(new Error('boom'))
    drivingApi.getDeprivation = jest
      .fn()
      .mockResolvedValue(noDeprivationResponse)

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data).toHaveLength(1)
    expect(result.data[0].totalPenaltyPoints).toBeUndefined()
    expect(result.data[0].hasActiveDeprivation).toBe(false)
    expect(logger.warn).toHaveBeenCalled()
  })

  it('degrades only the deprivation field when getDeprivation throws, keeping the successful penalty points field', async () => {
    penaltyPointsClient.penaltyPointDetails = jest
      .fn()
      .mockResolvedValue([{ points: 2 }, { points: 3 }])
    drivingApi.getDeprivation = jest.fn().mockRejectedValue(new Error('boom'))

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data).toHaveLength(1)
    expect(result.data[0].totalPenaltyPoints).toBe(5)
    expect(result.data[0].hasActiveDeprivation).toBeUndefined()
    expect(logger.warn).toHaveBeenCalled()
  })

  it('degrades both fields when both penaltyPointDetails and getDeprivation throw', async () => {
    penaltyPointsClient.penaltyPointDetails = jest
      .fn()
      .mockRejectedValue(new Error('boom'))
    drivingApi.getDeprivation = jest.fn().mockRejectedValue(new Error('boom'))

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data).toHaveLength(1)
    expect(result.data[0].totalPenaltyPoints).toBeUndefined()
    expect(result.data[0].hasActiveDeprivation).toBeUndefined()
    expect(logger.warn).toHaveBeenCalledTimes(2)
  })

  it('returns no license data when there is no license, discarding any concurrently fetched penalty/deprivation data', async () => {
    drivingApi.getCurrentLicenseV5 = jest.fn().mockResolvedValue(null)

    const client = buildClient()
    const result = await client.getLicenses(createUser())

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data).toHaveLength(0)
  })

  it('kicks off the license fetch and the penalty-points/deprivation fetch concurrently rather than sequentially', async () => {
    let resolveLicense: (value: { name: string }) => void = () => undefined
    drivingApi.getCurrentLicenseV5 = jest.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLicense = resolve
        }),
    )

    const client = buildClient()
    const resultPromise = client.getLicenses(createUser())

    // Flush pending microtasks without ever resolving the license fetch, to
    // verify the penalty-points/deprivation calls don't wait on it.
    await Promise.resolve()
    await Promise.resolve()

    expect(penaltyPointsClient.penaltyPointDetails).toHaveBeenCalled()
    expect(drivingApi.getDeprivation).toHaveBeenCalled()

    resolveLicense({ name: 'Jon Jonsson' })
    const result = await resultPromise

    expect(result.ok).toBe(true)
  })
})
