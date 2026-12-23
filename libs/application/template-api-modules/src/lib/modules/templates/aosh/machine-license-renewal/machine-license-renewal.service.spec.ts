import { Test, TestingModule } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { coreErrorMessages, NO, YES } from '@island.is/application/core'
import {
  medicalCertificate,
  payment,
  prerequisites,
} from '@island.is/application/templates/aosh/machine-license-renewal'
import { createApplication } from '@island.is/application/testing'
import {
  ApplicationTypes,
  FormValue,
  InstitutionNationalIds,
  NotificationType,
} from '@island.is/application/types'
import {
  SeminarsClientService,
  WorkMachineLicenseDto,
} from '@island.is/clients/seminars-ver'
import { FetchError } from '@island.is/clients/middlewares'
import { logger, LOGGER_PROVIDER } from '@island.is/logging'
import { createCurrentUser } from '@island.is/testing/fixtures'
import { AttachmentS3Service } from '../../../shared/services'
import { NotificationsService } from '../../../../notification/notifications.service'
import { MachineLicenseRenewalService } from './machine-license-renewal.service'

describe('MachineLicenseRenewalService', () => {
  let service: MachineLicenseRenewalService

  const applicant = {
    name: 'Gervimaður Afríka',
    nationalId: '0101302399',
    email: 'gervi@example.is',
    phoneNumber: '5812345',
  }

  const auth = createCurrentUser({
    nationalId: applicant.nationalId,
    scope: ['@island.is/applications:write'],
  })

  const mockGetWorkMachineLicense = jest.fn()
  const mockSubmitRenewal = jest.fn()
  const mockSubmitMedicalCertificate = jest.fn()
  const mockGetPaymentReceived = jest.fn()
  const mockGetFiles = jest.fn()
  const mockSendNotification = jest.fn()

  const registryName = 'Gervimaður Færeyjar'

  const identity = {
    data: { name: registryName, nationalId: applicant.nationalId },
    date: new Date(),
    status: 'success' as const,
  }

  const externalData = {
    identity,
    createCharge: {
      data: { id: 'charge-id' },
      date: new Date(),
      status: 'success' as const,
    },
  }

  const actionProps = (application = createApplication()) => ({
    application,
    auth,
    currentUserLocale: 'is' as const,
  })

  const expectTemplateApiError = (
    promise: Promise<unknown>,
    errorReason: object,
  ) => expect(promise).rejects.toMatchObject({ problem: { errorReason } })

  const aoshProblem = () =>
    FetchError.buildMock(
      {
        status: 400,
        headers: { 'content-type': 'application/problem+json' },
      },
      JSON.stringify({ status: 400, title: 'One or more validation errors' }),
    )

  beforeEach(async () => {
    jest.clearAllMocks()
    mockGetFiles.mockResolvedValue([
      { fileName: 'vottord.pdf', fileContent: 'base64-content' },
    ])

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MachineLicenseRenewalService,
        { provide: LOGGER_PROVIDER, useValue: logger },
        {
          provide: SeminarsClientService,
          useValue: {
            getWorkMachineLicense: mockGetWorkMachineLicense,
            submitWorkMachineLicenseRenewalApplication: mockSubmitRenewal,
            submitWorkMachineLicenseRenewalMedicalCertificate:
              mockSubmitMedicalCertificate,
            getPaymentReceived: mockGetPaymentReceived,
          },
        },
        { provide: AttachmentS3Service, useValue: { getFiles: mockGetFiles } },
        {
          provide: NotificationsService,
          useValue: { sendNotification: mockSendNotification },
        },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'SharedModuleConfig.clientLocationOrigin'
                ? 'https://island.is/umsoknir'
                : undefined,
          },
        },
      ],
    }).compile()

    service = module.get(MachineLicenseRenewalService)
  })

  describe('getWorkMachineLicense', () => {
    const fetchLicense = () =>
      service.getWorkMachineLicense(
        actionProps(
          createApplication({
            typeId: ApplicationTypes.MACHINE_LICENSE_RENEWAL,
          }),
        ),
      )

    const license: WorkMachineLicenseDto = {
      hasLicenseRightsToRenew: true,
      workMachineRightsDtos: [
        { category: 'D', categoryName: 'Körfukranar' },
        { category: 'E', categoryName: 'Gröfur' },
      ],
      workMachineRightsRenewedDtos: [
        { category: 'D', categoryName: 'Körfukranar' },
      ],
    }

    const noRightsToRenew = {
      title: prerequisites.errors.noRightsToRenewTitle,
      summary: prerequisites.errors.noRightsToRenew,
    }

    it('returns the license when it has renewable rights', async () => {
      mockGetWorkMachineLicense.mockResolvedValue(license)

      await expect(fetchLicense()).resolves.toEqual(license)
    })

    it('rejects when the license has no rights', async () => {
      mockGetWorkMachineLicense.mockResolvedValue({
        ...license,
        workMachineRightsDtos: [],
      })

      await expectTemplateApiError(fetchLicense(), {
        title: prerequisites.errors.noRightsTitle,
        summary: prerequisites.errors.noRights,
      })
    })

    it('rejects when AOSH reports no rights to renew', async () => {
      mockGetWorkMachineLicense.mockResolvedValue({
        ...license,
        hasLicenseRightsToRenew: false,
      })

      await expectTemplateApiError(fetchLicense(), noRightsToRenew)
    })

    it.each([
      ['missing', null],
      ['empty', []],
    ])(
      'rejects when the renewed rights are %s, even if AOSH reports rights to renew',
      async (_, workMachineRightsRenewedDtos) => {
        mockGetWorkMachineLicense.mockResolvedValue({
          ...license,
          workMachineRightsRenewedDtos,
        })

        await expectTemplateApiError(fetchLicense(), noRightsToRenew)
      },
    )

    it('rejects with a template message, not the AOSH error, when AOSH fails', async () => {
      mockGetWorkMachineLicense.mockRejectedValue(await aoshProblem())

      await expectTemplateApiError(fetchLicense(), {
        title: coreErrorMessages.errorDataProvider,
        summary: coreErrorMessages.failedDataProvider,
      })
    })
  })

  describe('submitApplication', () => {
    const submit = (license: FormValue) =>
      service.submitApplication(
        actionProps(
          createApplication({
            typeId: ApplicationTypes.MACHINE_LICENSE_RENEWAL,
            answers: {
              applicant,
              medicalCertificate: [{ name: 'vottord.pdf', key: 'file-key' }],
              license,
            },
            externalData,
          }),
        ),
      )

    const sentApplication = () => mockSubmitRenewal.mock.calls[0][2]

    it('sends no delivery details when no plastic card is requested', async () => {
      await submit({
        plasticCard: NO,
        deliveryMethod: 'otherAddress',
        address: 'Gömul gata 1',
        postalCode: '101',
      })

      expect(mockSubmitRenewal).toHaveBeenCalledWith(auth, expect.any(String), {
        applicationId: expect.any(String),
        paymentId: 'charge-id',
        email: applicant.email,
        phoneNumber: applicant.phoneNumber,
        wouldLikePlasticCard: false,
        sendToLegalAddress: undefined,
        sendToAddress: undefined,
        medicalCertificate: {
          content: 'base64-content',
          fileName: 'vottord.pdf',
          extension: 'pdf',
        },
      })
    })

    it('sends the card to the legal domicile, ignoring another address entered earlier', async () => {
      await submit({
        plasticCard: YES,
        deliveryMethod: 'legalDomicile',
        address: 'Gömul gata 1',
        postalCode: '101',
        recipient: 'Jón Jónsson',
      })

      expect(sentApplication()).toMatchObject({
        wouldLikePlasticCard: true,
        sendToLegalAddress: true,
      })
      expect(sentApplication().sendToAddress).toBeUndefined()
    })

    it('sends the card to another address with the given recipient', async () => {
      await submit({
        plasticCard: YES,
        deliveryMethod: 'otherAddress',
        address: 'Borgartún 6',
        postalCode: '105',
        recipient: '  Jón Jónsson  ',
      })

      expect(sentApplication()).toMatchObject({
        wouldLikePlasticCard: true,
        sendToLegalAddress: false,
      })
      expect(sentApplication().sendToAddress).toEqual({
        address: 'Borgartún 6',
        postalCode: 105,
        addressedTo: 'Jón Jónsson',
      })
    })

    it.each([
      ['omitted', {}],
      ['blank', { recipient: '   ' }],
    ])(
      'addresses the card to the applicant by their registry name when the recipient is %s',
      async (_, recipient) => {
        await submit({
          plasticCard: YES,
          deliveryMethod: 'otherAddress',
          address: 'Borgartún 6',
          postalCode: '105',
          ...recipient,
        })

        expect(sentApplication().sendToAddress).toEqual({
          address: 'Borgartún 6',
          postalCode: 105,
          addressedTo: registryName,
        })
      },
    )

    it('rejects without calling AOSH when the medical certificate is missing', async () => {
      mockGetFiles.mockResolvedValue([])

      await expectTemplateApiError(
        submit({ plasticCard: YES, deliveryMethod: 'legalDomicile' }),
        {
          title: coreErrorMessages.failedDataProviderSubmit,
          summary: medicalCertificate.errors.notFound,
        },
      )
      expect(mockSubmitRenewal).not.toHaveBeenCalled()
    })

    it('tells the applicant to contact AOSH when AOSH does not accept the application', async () => {
      mockSubmitRenewal.mockRejectedValue(
        await FetchError.buildMock({ status: 400 }),
      )

      await expectTemplateApiError(submit({ plasticCard: NO }), {
        title: coreErrorMessages.failedDataProviderSubmit,
        summary: payment.errors.applicationNotAccepted,
      })
    })

    it('rejects with the connection message on other AOSH errors', async () => {
      mockSubmitRenewal.mockRejectedValue(
        await FetchError.buildMock({ status: 500 }),
      )

      await expectTemplateApiError(submit({ plasticCard: NO }), {
        title: coreErrorMessages.defaultTemplateApiError,
        summary: coreErrorMessages.cantConnectToVer,
      })
    })
  })

  describe('verifyPaymentReceived', () => {
    const verify = (data = externalData) =>
      service.verifyPaymentReceived(
        actionProps(
          createApplication({
            typeId: ApplicationTypes.MACHINE_LICENSE_RENEWAL,
            externalData: data,
          }),
        ),
      )

    it('returns the payment status when the payment has been received', async () => {
      mockGetPaymentReceived.mockResolvedValue({ paymentRecieved: true })

      await expect(verify()).resolves.toEqual({ paymentRecieved: true })
      expect(mockGetPaymentReceived).toHaveBeenCalledWith(
        auth,
        expect.any(String),
        'charge-id',
      )
    })

    it('rejects when the payment has not been received', async () => {
      mockGetPaymentReceived.mockResolvedValue({ paymentRecieved: false })

      await expectTemplateApiError(verify(), {
        title: coreErrorMessages.failedDataProviderSubmit,
        summary: payment.errors.paymentNotReceived,
      })
    })

    it('asks the applicant to try again, not with the AOSH error, when AOSH fails', async () => {
      mockGetPaymentReceived.mockRejectedValue(await aoshProblem())

      await expectTemplateApiError(verify(), {
        title: coreErrorMessages.failedDataProviderSubmit,
        summary: payment.errors.paymentNotReceived,
      })
    })

    it('rejects with a template message without calling AOSH when there is no payment id', async () => {
      await expectTemplateApiError(
        verify({ identity } as typeof externalData),
        {
          title: coreErrorMessages.failedDataProviderSubmit,
          summary: coreErrorMessages.defaultTemplateApiError,
        },
      )
      expect(mockGetPaymentReceived).not.toHaveBeenCalled()
    })
  })

  describe('sendMedicalCertificateRequiredNotification', () => {
    it('notifies the applicant with a link to the application', async () => {
      const application = createApplication({
        id: 'application-id',
        applicant: applicant.nationalId,
        typeId: ApplicationTypes.MACHINE_LICENSE_RENEWAL,
      })

      await service.sendMedicalCertificateRequiredNotification(
        actionProps(application),
      )

      expect(mockSendNotification).toHaveBeenCalledWith({
        type: NotificationType.MachineLicenseRenewalMedicalCertificateRequired,
        messageParties: {
          recipient: applicant.nationalId,
          sender: InstitutionNationalIds.VINNUEFTIRLITID,
        },
        applicationId: 'application-id',
        args: {
          applicationLink:
            'https://island.is/umsoknir/endurnyjun-vinnuvelaskirteinis/application-id',
        },
      })
    })
  })

  describe('submitNewMedicalCertificate', () => {
    const submitNew = (answers: FormValue) =>
      service.submitNewMedicalCertificate(
        actionProps(
          createApplication({
            typeId: ApplicationTypes.MACHINE_LICENSE_RENEWAL,
            answers,
          }),
        ),
      )

    const answers = {
      medicalCertificate: [{ name: 'vottord.pdf', key: 'old-key' }],
      newMedicalCertificate: [{ name: 'nytt.pdf', key: 'new-key' }],
    }

    it('sends the new certificate, not the original one, to AOSH', async () => {
      mockGetFiles.mockResolvedValue([
        { fileName: 'nytt.pdf', fileContent: 'new-content' },
      ])

      await submitNew(answers)

      expect(mockGetFiles).toHaveBeenCalledWith(expect.anything(), [
        'newMedicalCertificate',
      ])
      expect(mockSubmitMedicalCertificate).toHaveBeenCalledWith(
        auth,
        expect.any(String),
        { content: 'new-content', fileName: 'nytt.pdf', extension: 'pdf' },
      )
    })

    it.each([400, 404])(
      'tells the applicant AOSH did not accept the certificate on a %s',
      async (status) => {
        mockSubmitMedicalCertificate.mockRejectedValue(
          await FetchError.buildMock({ status }),
        )

        await expectTemplateApiError(submitNew(answers), {
          title: coreErrorMessages.failedDataProviderSubmit,
          summary: medicalCertificate.errors.notAccepted,
        })
      },
    )

    it('rejects with the connection message on other AOSH errors', async () => {
      mockSubmitMedicalCertificate.mockRejectedValue(
        await FetchError.buildMock({ status: 500 }),
      )

      await expectTemplateApiError(submitNew(answers), {
        title: coreErrorMessages.defaultTemplateApiError,
        summary: coreErrorMessages.cantConnectToVer,
      })
    })

    it('rejects when the new certificate is missing', async () => {
      await expectTemplateApiError(submitNew({}), {
        title: coreErrorMessages.failedDataProviderSubmit,
        summary: medicalCertificate.errors.required,
      })
      expect(mockGetFiles).not.toHaveBeenCalled()
      expect(mockSubmitMedicalCertificate).not.toHaveBeenCalled()
    })
  })
})
