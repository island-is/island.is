import type { ApplicationWithAttachments } from '@island.is/application/types'
import type { DrivingLicenseService } from '@island.is/api/domains/driving-license'
import type { User } from '@island.is/auth-nest-tools'
import type { Logger } from '@island.is/logging'
import type { SharedTemplateApiService } from '../../../shared'
import type { AttachmentS3Service } from '../../../shared/services'
import { DrivingLicenseRenewal65Service } from './driving-license-renewal-65.service'

describe('DrivingLicenseRenewal65Service.submitApplication', () => {
  const auth = { nationalId: '0101302399' } as User

  const thjodskraPhotos = [
    { biometricId: 'face-1', contentSpecification: 'FACIAL' },
    { biometricId: 'signature-1', contentSpecification: 'SIGNATURE' },
  ]

  const noToAll = {
    usesContactGlasses: false,
    hasReducedPeripheralVision: false,
    hasEpilepsy: false,
    hasHeartDisease: false,
    hasMentalIllness: false,
    usesMedicalDrugs: false,
    isAlcoholic: false,
    hasDiabetes: false,
    isDisabled: false,
    hasOtherDiseases: false,
  }

  const setup = ({ paid = true, rlsSuccess = true } = {}) => {
    const applyForRenewal65 = jest.fn().mockResolvedValue({
      success: rlsSuccess,
      applicationGuid: 'rls-guid',
    })
    const getFiles = jest
      .fn()
      .mockResolvedValue([{ fileName: 'vottord.JPG', fileContent: 'base64' }])
    const service = new DrivingLicenseRenewal65Service(
      { info: jest.fn(), error: jest.fn() } as unknown as Logger,
      {
        getPaymentStatus: jest.fn().mockResolvedValue({ fulfilled: paid }),
      } as unknown as SharedTemplateApiService,
      { getFiles } as unknown as AttachmentS3Service,
      { applyForRenewal65 } as unknown as DrivingLicenseService,
    )
    return { service, applyForRenewal65, getFiles }
  }

  const application = ({
    age = 70,
    answers = {},
  }: {
    age?: number
    answers?: Record<string, unknown>
  } = {}) =>
    ({
      id: 'application-id',
      answers: {
        phone: '+354 611-1111',
        email: 'test@example.com',
        selectLicensePhoto: 'face-1',
        delivery: { deliveryMethod: 'district', jurisdiction: '12' },
        ...answers,
      },
      externalData: {
        nationalRegistry: { data: { age } },
        currentLicense: { data: { categories: [{ nr: 'B' }] } },
        allPhotosFromThjodskra: { data: { images: thjodskraPhotos } },
      },
    } as unknown as ApplicationWithAttachments)

  it('sends the renewal to RLS with the chosen photo, district and contact details', async () => {
    const { service, applyForRenewal65, getFiles } = setup()

    const result = await service.submitApplication({
      application: application(),
      auth,
    } as never)

    expect(applyForRenewal65).toHaveBeenCalledWith(auth, {
      jurisdiction: 12,
      primaryPhoneNumber: '6111111',
      studentEmail: 'test@example.com',
      sendPlasticToPerson: false,
      contentList: undefined,
      healthDeclaration: noToAll,
      photoBiometricsId: 'face-1',
      signatureBiometricsId: 'signature-1',
    })
    expect(getFiles).not.toHaveBeenCalled()
    expect(result).toEqual({ success: true, applicationGuid: 'rls-guid' })
  })

  it('sends the health certificate when one is needed, and Kópavogur for post', async () => {
    const { service, applyForRenewal65 } = setup()

    await service.submitApplication({
      application: application({
        age: 80,
        answers: {
          selectLicensePhoto: 'qualityPhoto',
          delivery: { deliveryMethod: 'post' },
          healthCertificate: [{ name: 'vottord.JPG', key: 'key' }],
        },
      }),
      auth,
    } as never)

    expect(applyForRenewal65).toHaveBeenCalledWith(
      auth,
      expect.objectContaining({
        healthDeclaration: undefined,
        jurisdiction: 37,
        sendPlasticToPerson: true,
        photoBiometricsId: null,
        signatureBiometricsId: null,
        contentList: [
          {
            fileName: 'vottord.JPG',
            fileExtension: 'jpeg',
            contentType: 'image/jpeg',
            content: 'base64',
            description: 'Laeknisvottord',
          },
        ],
      }),
    )
  })

  it('sends the health declaration answers with the certificate they ask for', async () => {
    const { service, applyForRenewal65 } = setup()

    await service.submitApplication({
      application: application({
        answers: {
          healthDeclaration: { hasDiabetes: 'yes', hasEpilepsy: 'no' },
          healthCertificate: [{ name: 'vottord.pdf', key: 'key' }],
        },
      }),
      auth,
    } as never)

    expect(applyForRenewal65).toHaveBeenCalledWith(
      auth,
      expect.objectContaining({
        healthDeclaration: { ...noToAll, hasDiabetes: true },
        contentList: [expect.objectContaining({ fileName: 'vottord.JPG' })],
      }),
    )
  })

  it('sends nothing to RLS when the payment is not fulfilled', async () => {
    const { service, applyForRenewal65 } = setup({ paid: false })

    await expect(
      service.submitApplication({ application: application(), auth } as never),
    ).rejects.toThrow()
    expect(applyForRenewal65).not.toHaveBeenCalled()
  })

  it('sends nothing to RLS with fake data', async () => {
    const { service, applyForRenewal65 } = setup()

    const result = await service.submitApplication({
      application: application({
        answers: { fakeData: { useFakeData: 'yes' } },
      }),
      auth,
    } as never)

    expect(applyForRenewal65).not.toHaveBeenCalled()
    expect(result).toEqual({ success: true, applicationGuid: null })
  })

  it('fails when RLS does not accept the renewal', async () => {
    const { service } = setup({ rlsSuccess: false })

    await expect(
      service.submitApplication({ application: application(), auth } as never),
    ).rejects.toThrow()
  })
})
