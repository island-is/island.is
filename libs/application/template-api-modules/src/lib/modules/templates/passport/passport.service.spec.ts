import { Test, TestingModule } from '@nestjs/testing'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { PassportService } from './passport.service'
import { SharedTemplateApiService } from '../../shared'
import { DisabilityLicenseService } from '@island.is/clients/disability-license'
import { PassportsService } from '@island.is/clients/passports'
import { TemplateApiError } from '@island.is/nest/problem'
import { ApplicationTypes } from '@island.is/application/types'
import { createApplication } from '@island.is/application/testing'
import { createCurrentUser } from '@island.is/testing/fixtures'
import type { Locale } from '@island.is/shared/types'

const mockLogger = {
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  log: jest.fn(),
}

const mockSharedTemplateApiService = {
  getPaymentStatus: jest.fn(),
  createCharge: jest.fn(),
}

const mockPassportsService = {
  getCurrentPassport: jest.fn(),
  preregisterIdentityDocument: jest.fn(),
  preregisterChildIdentityDocument: jest.fn(),
}

const mockDisabilityLicenseService = {
  hasDisabilityLicense: jest.fn(),
}

describe('PassportService - ExpiresWithinRenewalTime Validation', () => {
  let service: PassportService
  let module: TestingModule

  const mockAuth = createCurrentUser({
    nationalId: '1234567890',
    scope: ['@island.is/applications:write'],
  })

  const createMockApplication = (
    forUser = true,
    childNationalId = '0987654321',
  ) => {
    return createApplication({
      typeId: ApplicationTypes.PASSPORT,
      answers: {
        approveExternalData: true,
        passport: forUser ? { userPassport: 'yes' } : { childPassport: 'yes' },
        personalInfo: {
          name: 'Test User',
          nationalId: '1234567890',
          email: 'test@example.com',
          phoneNumber: '5812345',
        },
        childsPersonalInfo: {
          name: 'Test Child',
          nationalId: childNationalId,
          guardian1: {
            name: 'Guardian One',
            nationalId: '1234567890',
            email: 'guardian@example.com',
            phoneNumber: '5812345',
          },
        },
        service: {
          type: 'regular',
        },
        chargeItemCode: 'AY110',
      },
    })
  }

  const childNationalId = '0987654321'
  const applicationForUser = createMockApplication(true)
  const applicationForChild = createMockApplication(false, childNationalId)

  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [
        PassportService,
        {
          provide: LOGGER_PROVIDER,
          useValue: mockLogger,
        },
        {
          provide: SharedTemplateApiService,
          useValue: mockSharedTemplateApiService,
        },
        {
          provide: PassportsService,
          useValue: mockPassportsService,
        },
        {
          provide: DisabilityLicenseService,
          useValue: mockDisabilityLicenseService,
        },
      ],
    }).compile()
    service = module.get<PassportService>(PassportService)
  })

  beforeEach(() => {
    // Default mock for payment status (always fulfilled)
    mockSharedTemplateApiService.getPaymentStatus.mockResolvedValue({
      fulfilled: true,
    })

    // Default success response for preregistration
    mockPassportsService.preregisterIdentityDocument.mockResolvedValue({
      success: true,
      orderId: ['123'],
    })
    mockPassportsService.preregisterChildIdentityDocument.mockResolvedValue({
      success: true,
      orderId: ['456'],
    })
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  afterAll(async () => {
    await module.close()
  })

  describe('User Passport Expiration Validation', () => {
    it('should allow submission when user passport expires within renewal time', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        userPassport: {
          number: 'A1234567',
          expiresWithinRenewalTime: true,
        },
      })

      const result = await service.submitPassportApplication({
        application: applicationForUser,
        auth: mockAuth,
        currentUserLocale: 'is' as Locale,
      })

      expect(result.success).toBe(true)
      expect(
        mockPassportsService.preregisterIdentityDocument,
      ).toHaveBeenCalled()
    })

    it('should allow submission when user passport is renewable but the expiry notice is not yet shown', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        userPassport: {
          number: 'A1234567',
          expiresWithinNoticeTime: false,
          expiresWithinRenewalTime: true,
        },
      })

      const result = await service.submitPassportApplication({
        application: applicationForUser,
        auth: mockAuth,
        currentUserLocale: 'is' as Locale,
      })

      expect(result.success).toBe(true)
      expect(
        mockPassportsService.preregisterIdentityDocument,
      ).toHaveBeenCalled()
    })

    it('should allow submission when user passport does not exist', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        userPassport: undefined,
      })

      const result = await service.submitPassportApplication({
        application: applicationForUser,
        auth: mockAuth,
        currentUserLocale: 'is' as Locale,
      })

      expect(result.success).toBe(true)
      expect(
        mockPassportsService.preregisterIdentityDocument,
      ).toHaveBeenCalled()
    })

    it('should throw TemplateApiError when user passport exists but does not expire within renewal time', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        userPassport: {
          number: 'A1234567',
          expiresWithinRenewalTime: false,
        },
      })

      await expect(
        service.submitPassportApplication({
          application: applicationForUser,
          auth: mockAuth,
          currentUserLocale: 'is' as Locale,
        }),
      ).rejects.toThrow(TemplateApiError)

      expect(
        mockPassportsService.preregisterIdentityDocument,
      ).not.toHaveBeenCalled()
    })

    it('should allow submission when user passport is null', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        userPassport: null,
      })

      const result = await service.submitPassportApplication({
        application: applicationForUser,
        auth: mockAuth,
        currentUserLocale: 'is' as Locale,
      })

      expect(result.success).toBe(true)
      expect(
        mockPassportsService.preregisterIdentityDocument,
      ).toHaveBeenCalled()
    })
  })

  describe('Child Passport Expiration Validation', () => {
    it('should allow submission when child passport has at least one passport that expires within renewal time', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        childPassports: [
          {
            childNationalId,
            passports: [
              {
                number: 'A1111111',
                expiresWithinRenewalTime: false,
              },
              {
                number: 'A2222222',
                expiresWithinRenewalTime: true, // At least one expires within renewal time
              },
            ],
          },
        ],
      })

      const result = await service.submitPassportApplication({
        application: applicationForChild,
        auth: mockAuth,
        currentUserLocale: 'is' as Locale,
      })

      expect(result.success).toBe(true)
      expect(
        mockPassportsService.preregisterChildIdentityDocument,
      ).toHaveBeenCalled()
    })

    it('should allow submission when child passport is not found', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        childPassports: [
          {
            childNationalId: 'different-id',
            passports: [
              {
                number: 'A1111111',
                expiresWithinRenewalTime: false,
              },
            ],
          },
        ],
      })

      const result = await service.submitPassportApplication({
        application: applicationForChild,
        auth: mockAuth,
        currentUserLocale: 'is' as Locale,
      })

      expect(result.success).toBe(true)
      expect(
        mockPassportsService.preregisterChildIdentityDocument,
      ).toHaveBeenCalled()
    })

    it('should allow submission when child passport has no passports array', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        childPassports: [
          {
            childNationalId,
            passports: undefined,
          },
        ],
      })

      const result = await service.submitPassportApplication({
        application: applicationForChild,
        auth: mockAuth,
        currentUserLocale: 'is' as Locale,
      })

      expect(result.success).toBe(true)
      expect(
        mockPassportsService.preregisterChildIdentityDocument,
      ).toHaveBeenCalled()
    })

    it('should allow submission when child passport has empty passports array', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        childPassports: [
          {
            childNationalId,
            passports: [],
          },
        ],
      })

      const result = await service.submitPassportApplication({
        application: applicationForChild,
        auth: mockAuth,
        currentUserLocale: 'is' as Locale,
      })

      expect(result.success).toBe(true)
      expect(
        mockPassportsService.preregisterChildIdentityDocument,
      ).toHaveBeenCalled()
    })

    it('should throw TemplateApiError when child has passports but none expire within renewal time', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        childPassports: [
          {
            childNationalId,
            passports: [
              {
                number: 'A1111111',
                expiresWithinRenewalTime: false,
              },
              {
                number: 'A2222222',
                expiresWithinRenewalTime: false, // None expire within renewal time
              },
            ],
          },
        ],
      })

      await expect(
        service.submitPassportApplication({
          application: applicationForChild,
          auth: mockAuth,
          currentUserLocale: 'is' as Locale,
        }),
      ).rejects.toThrow(TemplateApiError)

      expect(
        mockPassportsService.preregisterChildIdentityDocument,
      ).not.toHaveBeenCalled()
    })

    it('should throw TemplateApiError when child has single passport that does not expire within renewal time', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        childPassports: [
          {
            childNationalId,
            passports: [
              {
                number: 'A1111111',
                expiresWithinRenewalTime: false,
              },
            ],
          },
        ],
      })

      await expect(
        service.submitPassportApplication({
          application: applicationForChild,
          auth: mockAuth,
          currentUserLocale: 'is' as Locale,
        }),
      ).rejects.toThrow(TemplateApiError)

      expect(
        mockPassportsService.preregisterChildIdentityDocument,
      ).not.toHaveBeenCalled()
    })

    it('should handle edge case when expiresWithinRenewalTime is undefined', async () => {
      mockPassportsService.getCurrentPassport.mockResolvedValue({
        childPassports: [
          {
            childNationalId,
            passports: [
              {
                number: 'A1111111',
                expiresWithinRenewalTime: undefined,
              },
            ],
          },
        ],
      })

      await expect(
        service.submitPassportApplication({
          application: applicationForChild,
          auth: mockAuth,
          currentUserLocale: 'is' as Locale,
        }),
      ).rejects.toThrow(TemplateApiError)

      expect(
        mockPassportsService.preregisterChildIdentityDocument,
      ).not.toHaveBeenCalled()
    })
  })
})

describe('PassportService - createCharge expected charge code', () => {
  let service: PassportService
  let module: TestingModule

  const mockAuth = createCurrentUser({
    nationalId: '0101902097',
    scope: ['@island.is/applications:write'],
  })

  const applicationWith = (overrides: {
    serviceType: 'regular' | 'express'
    chargeItemCode: string
    child?: boolean
    userPassport?: string
    childPassport?: string
    hasDisabilityLicense?: boolean
    disabilityCheckbox?: string[]
  }) =>
    createApplication({
      typeId: ApplicationTypes.PASSPORT,
      answers: {
        approveExternalData: true,
        passport: {
          userPassport:
            overrides.userPassport ??
            (overrides.child ? '' : 'yes'),
          childPassport:
            overrides.childPassport ??
            (overrides.child ? '0987654321' : ''),
        },
        personalInfo: {
          name: 'Test User',
          nationalId: '0101902097',
          email: 'test@example.com',
          phoneNumber: '5812345',
          hasDisabilityLicense: overrides.hasDisabilityLicense ?? false,
          disabilityCheckbox: overrides.disabilityCheckbox ?? [],
        },
        childsPersonalInfo: overrides.child
          ? {
              name: 'Test Child',
              nationalId: '0987654321',
              guardian1: {
                name: 'Guardian One',
                nationalId: '0101902097',
                email: 'guardian@example.com',
                phoneNumber: '5812345',
              },
            }
          : undefined,
        service: { type: overrides.serviceType },
        chargeItemCode: overrides.chargeItemCode,
      },
      externalData: {
        identityDocument: {
          data: {
            childPassports: [
              {
                childNationalId: '0987654321',
                secondParent: '0303304444',
              },
            ],
          },
        },
      },
    })

  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [
        PassportService,
        { provide: LOGGER_PROVIDER, useValue: mockLogger },
        {
          provide: SharedTemplateApiService,
          useValue: mockSharedTemplateApiService,
        },
        { provide: PassportsService, useValue: mockPassportsService },
        {
          provide: DisabilityLicenseService,
          useValue: mockDisabilityLicenseService,
        },
      ],
    }).compile()
    service = module.get<PassportService>(PassportService)
  })

  beforeEach(() => {
    mockSharedTemplateApiService.createCharge.mockResolvedValue({
      paymentUrl: 'https://payments.example/passport',
    })
    mockDisabilityLicenseService.hasDisabilityLicense.mockResolvedValue(false)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  afterAll(async () => {
    await module.close()
  })

  it.each([
    ['regular', 'AY110', 'AY105', false],
    ['express', 'AY101', 'AY106', false],
    ['regular', 'AY102', 'AY107', true],
    ['express', 'AY111', 'AY108', true],
  ] as const)(
    'charges %s passport with expected code %s instead of tampered %s',
    async (serviceType, tamperedCode, expectedCode, child) => {
      const application = applicationWith({
        serviceType,
        chargeItemCode: tamperedCode,
        child,
      })

      await service.createCharge({ application, auth: mockAuth })

      expect(mockSharedTemplateApiService.createCharge).toHaveBeenCalledWith(
        mockAuth,
        application.id,
        '6509142520',
        [{ code: expectedCode }],
      )
    },
  )

  it('requires server-verified disability eligibility for the disability discount', async () => {
    const application = applicationWith({
      serviceType: 'regular',
      chargeItemCode: 'AY105',
      hasDisabilityLicense: true,
      disabilityCheckbox: ['YES'],
    })

    await service.createCharge({ application, auth: mockAuth })
    expect(mockSharedTemplateApiService.createCharge).toHaveBeenLastCalledWith(
      mockAuth,
      application.id,
      '6509142520',
      [{ code: 'AY105' }],
    )

    mockDisabilityLicenseService.hasDisabilityLicense.mockResolvedValue(true)
    await service.createCharge({ application, auth: mockAuth })
    expect(mockSharedTemplateApiService.createCharge).toHaveBeenLastCalledWith(
      mockAuth,
      application.id,
      '6509142520',
      [{ code: 'AY107' }],
    )
  })

  it('does not apply a child discount when the adult passport branch is selected', async () => {
    const application = applicationWith({
      serviceType: 'regular',
      chargeItemCode: 'AY105',
      userPassport: 'yes',
      childPassport: '0987654321',
    })

    await service.createCharge({ application, auth: mockAuth })

    expect(mockSharedTemplateApiService.createCharge).toHaveBeenCalledWith(
      mockAuth,
      application.id,
      '6509142520',
      [{ code: 'AY105' }],
    )
  })

  it('requires the selected child passport to exist for a child discount', async () => {
    const application = applicationWith({
      serviceType: 'regular',
      chargeItemCode: 'AY107',
      child: true,
      childPassport: '9999999999',
    })

    await service.createCharge({ application, auth: mockAuth })

    expect(mockSharedTemplateApiService.createCharge).toHaveBeenCalledWith(
      mockAuth,
      application.id,
      '6509142520',
      [{ code: 'AY105' }],
    )
  })
})
