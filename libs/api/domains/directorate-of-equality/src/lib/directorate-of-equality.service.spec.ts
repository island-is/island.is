import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException } from '@nestjs/common'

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
  let getPartnerClientApplications: jest.Mock
  let getPartnerClient: jest.Mock
  let submitPartnerClientApplication: jest.Mock

  beforeEach(async () => {
    getCompany = jest.fn()
    getApiKeys = jest.fn().mockResolvedValue({ apiKeys: [] })
    getPartnerClientKeys = jest.fn().mockResolvedValue({ keys: [] })
    getPartnerDelegations = jest.fn().mockResolvedValue({ delegations: [] })
    getPartnerProviders = jest.fn().mockResolvedValue({ providers: [] })
    getPartnerClientApplications = jest
      .fn()
      .mockResolvedValue({ applications: [] })
    submitPartnerClientApplication = jest.fn().mockResolvedValue({})
    getPartnerClient = jest
      .fn()
      .mockRejectedValue(await FetchError.buildMock({ status: 404 }))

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
            getPartnerClientApplications,
            submitPartnerClientApplication,
            getPartnerClient,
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

  describe('getServiceProviderApplicationSummary', () => {
    const application = (id: string, status: string) => ({
      id,
      name: 'Prófunarfélag ehf.',
      payrollSystemName: 'Kjarni',
      contactEmail: 'umsokn@example.com',
      status,
      createdAt: new Date('2026-12-14T10:00:00.000Z'),
      submittedByName: null,
      decidedAt: new Date('2026-12-15T09:00:00.000Z'),
      rejectionReason: 'Vantar upplýsingar',
    })

    it('returns the newest application, dates as Date', async () => {
      getPartnerClientApplications.mockResolvedValue({
        applications: [
          application('newest', 'REJECTED'),
          application('older', 'REJECTED'),
        ],
      })

      await expect(
        service.getServiceProviderApplicationSummary(user),
      ).resolves.toEqual({
        isServiceProvider: false,
        latestApplication: {
          id: 'newest',
          name: 'Prófunarfélag ehf.',
          payrollSystemName: 'Kjarni',
          contactEmail: 'umsokn@example.com',
          status: 'REJECTED',
          createdAt: new Date('2026-12-14T10:00:00.000Z'),
          submittedByName: null,
          decidedAt: new Date('2026-12-15T09:00:00.000Z'),
          rejectionReason: 'Vantar upplýsingar',
        },
      })
    })

    it('has no latest application before the company applies', async () => {
      await expect(
        service.getServiceProviderApplicationSummary(user),
      ).resolves.toEqual({ isServiceProvider: false, latestApplication: null })
    })

    it('treats a 404 on the applications list as an error', async () => {
      const error = await FetchError.buildMock({ status: 404 })
      getPartnerClientApplications.mockRejectedValue(error)

      await expect(
        service.getServiceProviderApplicationSummary(user),
      ).rejects.toBe(error)
    })

    it('takes provider status from the live provider record', async () => {
      getPartnerClientApplications.mockResolvedValue({
        applications: [application('newest', 'APPROVED')],
      })
      getPartnerClient.mockResolvedValue({ id: 'client-1' })

      await expect(
        service.getServiceProviderApplicationSummary(user),
      ).resolves.toMatchObject({ isServiceProvider: true })
    })

    it('is not a provider once the provider record is gone', async () => {
      getPartnerClientApplications.mockResolvedValue({
        applications: [application('newest', 'APPROVED')],
      })

      await expect(
        service.getServiceProviderApplicationSummary(user),
      ).resolves.toMatchObject({ isServiceProvider: false })
    })

    it('rethrows other errors from the provider lookup', async () => {
      const error = await FetchError.buildMock({ status: 500 })
      getPartnerClient.mockRejectedValue(error)

      await expect(
        service.getServiceProviderApplicationSummary(user),
      ).rejects.toBe(error)
    })
  })

  describe('applyServiceProvider', () => {
    it('sends the trimmed payroll system name', async () => {
      await expect(
        service.applyServiceProvider(user, { payrollSystemName: '  Kjarni ' }),
      ).resolves.toEqual({ success: true, errorMessage: null })
      expect(submitPartnerClientApplication).toHaveBeenCalledWith(user, {
        payrollSystemName: 'Kjarni',
      })
    })

    it('sends the trimmed contact email', async () => {
      await service.applyServiceProvider(user, {
        payrollSystemName: 'Kjarni',
        contactEmail: ' umsokn@example.com ',
      })
      expect(submitPartnerClientApplication).toHaveBeenCalledWith(user, {
        payrollSystemName: 'Kjarni',
        contactEmail: 'umsokn@example.com',
      })
    })

    it.each([null, '', '   '])(
      'leaves out a contact email of %p',
      async (contactEmail) => {
        await service.applyServiceProvider(user, {
          payrollSystemName: 'Kjarni',
          contactEmail,
        })
        expect(submitPartnerClientApplication).toHaveBeenCalledWith(user, {
          payrollSystemName: 'Kjarni',
        })
      },
    )

    it('refuses a name that is blank after trimming', async () => {
      await expect(
        service.applyServiceProvider(user, { payrollSystemName: '   ' }),
      ).rejects.toThrow(BadRequestException)
      expect(submitPartnerClientApplication).not.toHaveBeenCalled()
    })

    it.each([400, 409, 502])(
      'returns the Icelandic reason DMR gives with %s',
      async (status) => {
        // The client includes JSON error bodies (logErrorResponseBody).
        const error = await FetchError.buildMock({ status })
        error.body = { translatedMessage: 'Umsókn bíður afgreiðslu' }
        submitPartnerClientApplication.mockRejectedValue(error)

        await expect(
          service.applyServiceProvider(user, { payrollSystemName: 'Kjarni' }),
        ).resolves.toEqual({
          success: false,
          errorMessage: 'Umsókn bíður afgreiðslu',
        })
      },
    )

    it('returns no reason when DMR gave none', async () => {
      submitPartnerClientApplication.mockRejectedValue(
        await FetchError.buildMock({ status: 409 }),
      )

      await expect(
        service.applyServiceProvider(user, { payrollSystemName: 'Kjarni' }),
      ).resolves.toEqual({ success: false, errorMessage: null })
    })

    it('rethrows other errors', async () => {
      const error = await FetchError.buildMock({ status: 500 })
      submitPartnerClientApplication.mockRejectedValue(error)

      await expect(
        service.applyServiceProvider(user, { payrollSystemName: 'Kjarni' }),
      ).rejects.toBe(error)
    })

    it('refuses a person', async () => {
      const person = createCurrentUser({ nationalIdType: 'person' })

      await expect(
        service.applyServiceProvider(person, { payrollSystemName: 'Kjarni' }),
      ).rejects.toThrow()
      expect(submitPartnerClientApplication).not.toHaveBeenCalled()
    })
  })
})
