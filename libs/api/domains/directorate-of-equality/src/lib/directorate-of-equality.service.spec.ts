import { Test, TestingModule } from '@nestjs/testing'

import { DirectorateOfEqualityClientService } from '@island.is/clients/directorate-of-equality'
import { FetchError } from '@island.is/clients/middlewares'
import { logger, LOGGER_PROVIDER } from '@island.is/logging'
import { DownloadServiceConfig } from '@island.is/nest/config'
import { createCurrentUser } from '@island.is/testing/fixtures'

import { DirectorateOfEqualityApiKeyType } from './models/enums'
import { DirectorateOfEqualityService } from './directorate-of-equality.service'

describe('DirectorateOfEqualityService', () => {
  const user = createCurrentUser({ nationalIdType: 'company' })
  let service: DirectorateOfEqualityService
  let getCompany: jest.Mock
  let getApiKeys: jest.Mock
  let getPartnerClientKeys: jest.Mock
  let getPartnerDelegations: jest.Mock
  let getPartnerProviders: jest.Mock

  beforeEach(async () => {
    getCompany = jest.fn()
    getApiKeys = jest.fn().mockResolvedValue({ apiKeys: [] })
    getPartnerClientKeys = jest.fn().mockResolvedValue({ keys: [] })
    getPartnerDelegations = jest.fn().mockResolvedValue({ delegations: [] })
    getPartnerProviders = jest.fn().mockResolvedValue({ providers: [] })

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DirectorateOfEqualityService,
        { provide: LOGGER_PROVIDER, useValue: logger },
        { provide: DownloadServiceConfig.KEY, useValue: {} },
        {
          provide: DirectorateOfEqualityClientService,
          useValue: {
            getCompany,
            getApiKeys,
            getPartnerClientKeys,
            getPartnerDelegations,
            getPartnerProviders,
          },
        },
      ],
    }).compile()

    service = module.get(DirectorateOfEqualityService)
  })

  describe('getCompany', () => {
    it('returns null when the company is not registered', async () => {
      getCompany.mockRejectedValue(await FetchError.buildMock({ status: 404 }))

      await expect(service.getCompany(user)).resolves.toBeNull()
    })

    it('rethrows other errors', async () => {
      const error = await FetchError.buildMock({ status: 500 })
      getCompany.mockRejectedValue(error)

      await expect(service.getCompany(user)).rejects.toBe(error)
    })
  })

  describe('getApiKeys', () => {
    it('returns null when the company is not registered', async () => {
      getApiKeys.mockRejectedValue(await FetchError.buildMock({ status: 404 }))
      getCompany.mockRejectedValue(await FetchError.buildMock({ status: 404 }))

      await expect(service.getApiKeys(user)).resolves.toBeNull()
      expect(getPartnerClientKeys).not.toHaveBeenCalled()
    })

    it('returns null when only the keys endpoint 404s', async () => {
      getApiKeys.mockRejectedValue(await FetchError.buildMock({ status: 404 }))
      getCompany.mockResolvedValue({ isServiceProvider: false })

      await expect(service.getApiKeys(user)).resolves.toBeNull()
    })

    it('rethrows other errors', async () => {
      const error = await FetchError.buildMock({ status: 500 })
      getApiKeys.mockRejectedValue(error)
      getCompany.mockResolvedValue({ isServiceProvider: false })

      await expect(service.getApiKeys(user)).rejects.toBe(error)
    })

    it('returns the company keys for a registered company', async () => {
      getApiKeys.mockResolvedValue({
        apiKeys: [
          {
            id: 'key-1',
            companyId: 'company',
            keyId: 'abc',
            scopes: ['report:read'],
            createdVia: 'COMPANY',
            createdByNationalId: '0000000000',
            createdAt: new Date('2026-11-01'),
          },
        ],
      })
      getCompany.mockResolvedValue({ isServiceProvider: false })

      const result = await service.getApiKeys(user)

      expect(result?.items).toHaveLength(1)
      expect(result?.items[0]).toMatchObject({
        id: 'key-1',
        type: DirectorateOfEqualityApiKeyType.COMPANY,
      })
      expect(getPartnerClientKeys).not.toHaveBeenCalled()
    })
  })

  describe('getServiceProviders', () => {
    it('returns null when the company is not registered', async () => {
      getPartnerDelegations.mockRejectedValue(
        await FetchError.buildMock({ status: 404 }),
      )

      await expect(service.getServiceProviders(user)).resolves.toBeNull()
    })

    it('rethrows other errors', async () => {
      const error = await FetchError.buildMock({ status: 500 })
      getPartnerDelegations.mockRejectedValue(error)

      await expect(service.getServiceProviders(user)).rejects.toBe(error)
    })
  })

  describe('getAvailableServiceProviders', () => {
    it('returns null when the company is not registered', async () => {
      getPartnerDelegations.mockRejectedValue(
        await FetchError.buildMock({ status: 404 }),
      )

      await expect(
        service.getAvailableServiceProviders(user),
      ).resolves.toBeNull()
    })

    it('returns the providers for a registered company', async () => {
      await expect(service.getAvailableServiceProviders(user)).resolves.toEqual(
        { items: [] },
      )
    })
  })
})
