import { Test, TestingModule } from '@nestjs/testing'
import {
  AddressDeliveryType,
  externalData as externalDataMessages,
} from '@island.is/application/templates/aosh/machine-license-card-reissue'
import { coreErrorMessages } from '@island.is/application/core'
import { createApplication } from '@island.is/application/testing'
import { ApplicationTypes } from '@island.is/application/types'
import { SeminarsClientService } from '@island.is/clients/seminars-ver'
import { FetchError } from '@island.is/clients/middlewares'
import { logger, LOGGER_PROVIDER } from '@island.is/logging'
import { createCurrentUser } from '@island.is/testing/fixtures'
import { MachineLicenseCardReissueTemplateService } from './machine-license-card-reissue.service'

describe('MachineLicenseCardReissueTemplateService', () => {
  let service: MachineLicenseCardReissueTemplateService

  const auth = createCurrentUser({
    nationalId: '0101302399',
    scope: ['@island.is/applications:write'],
  })

  const mockGetWorkMachineLicense = jest.fn()
  const mockOrderCard = jest.fn()

  const application = createApplication({
    typeId: ApplicationTypes.MACHINE_LICENSE_CARD_REISSUE,
    answers: {
      applicant: {
        email: 'gervi@example.is',
        phoneNumber: '5812345',
      },
      cardDelivery: { type: AddressDeliveryType.CURRENT },
    },
  })

  const actionProps = {
    application,
    auth,
    currentUserLocale: 'is' as const,
  }

  const expectTemplateApiError = (
    promise: Promise<unknown>,
    errorReason: object,
  ) => expect(promise).rejects.toMatchObject({ problem: { errorReason } })

  const cannotOrderCard = {
    title: externalDataMessages.ver.cannotOrderCardTitle,
    summary: externalDataMessages.ver.cannotOrderCardSummary,
  }

  const licenseFetchFailed = {
    title: coreErrorMessages.defaultTemplateApiError,
    summary: externalDataMessages.ver.dataError,
  }

  beforeEach(async () => {
    jest.clearAllMocks()

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MachineLicenseCardReissueTemplateService,
        { provide: LOGGER_PROVIDER, useValue: logger },
        {
          provide: SeminarsClientService,
          useValue: {
            getWorkMachineLicense: mockGetWorkMachineLicense,
            orderWorkMachineLicenseCard: mockOrderCard,
          },
        },
      ],
    }).compile()

    service = module.get(MachineLicenseCardReissueTemplateService)
  })

  describe('getLicenses', () => {
    it('returns when the applicant can order a card', async () => {
      mockGetWorkMachineLicense.mockResolvedValue({
        hasLicenseToPurchase: true,
      })

      await expect(service.getLicenses(actionProps)).resolves.toEqual({
        hasLicenseToPurchase: true,
      })
      expect(mockGetWorkMachineLicense).toHaveBeenCalledWith(
        auth,
        application.id,
      )
    })

    it.each([false, undefined])(
      'rejects when hasLicenseToPurchase is %s',
      async (hasLicenseToPurchase) => {
        mockGetWorkMachineLicense.mockResolvedValue({ hasLicenseToPurchase })

        await expectTemplateApiError(
          service.getLicenses(actionProps),
          cannotOrderCard,
        )
      },
    )

    it('rejects with a data error when the license cannot be fetched', async () => {
      mockGetWorkMachineLicense.mockRejectedValue(new Error('VER down'))

      await expectTemplateApiError(
        service.getLicenses(actionProps),
        licenseFetchFailed,
      )
    })
  })

  describe('submitApplication', () => {
    it('orders the card', async () => {
      mockOrderCard.mockResolvedValue(undefined)

      await expect(service.submitApplication(actionProps)).resolves.toEqual({
        success: true,
      })
      expect(mockOrderCard).toHaveBeenCalledWith(
        auth,
        expect.objectContaining({
          applicationId: application.id,
          sendToLegalAddress: true,
        }),
      )
    })

    it('tells the applicant to contact Vinnueftirlitið when the order is not accepted', async () => {
      mockOrderCard.mockRejectedValue(
        await FetchError.buildMock({ status: 400 }),
      )

      await expectTemplateApiError(service.submitApplication(actionProps), {
        title: coreErrorMessages.defaultTemplateApiError,
        summary: externalDataMessages.ver.submitNotAccepted,
      })
    })

    it('rejects with a submit error when the order fails', async () => {
      mockOrderCard.mockRejectedValue(new Error('VER down'))

      await expectTemplateApiError(service.submitApplication(actionProps), {
        title: coreErrorMessages.defaultTemplateApiError,
        summary: externalDataMessages.ver.submitError,
      })
    })
  })
})
