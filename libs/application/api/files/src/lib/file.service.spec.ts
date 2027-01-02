import { Test } from '@nestjs/testing'
import { FileService } from './file.service'
import {
  SigningModule,
  signingModuleConfig,
  SigningService,
} from '@island.is/dokobit-signing'
import { AwsModule, S3Service } from '@island.is/nest/aws'
import { Application } from '@island.is/application/api/core'
import { ApplicationTypes } from '@island.is/application/types'
import { LoggingModule } from '@island.is/logging'
import { defineConfig, ConfigModule } from '@island.is/nest/config'
import { FileStorageConfig } from '@island.is/file-storage'

describe('FileService', () => {
  let service: FileService
  let signingService: SigningService
  let s3Service: S3Service
  const signingServiceRequestSignatureResponse = {
    controlCode: 'code',
    documentToken: 'token',
  }

  const bucket = 'test-bucket'
  const ApplicationFilesConfig = defineConfig({
    name: 'ApplicationFilesModule',
    load: () => ({
      attachmentBucket: bucket,
      presignBucket: bucket,
      redis: {
        nodes: 'nodes',
        ssl: false,
      },
    }),
  })

  const applicationId = '1111-2222-3333-4444'

  const parentB = {
    id: 'id',
    fullName: 'parent b',
    nationalId: '0022993322',
    address: {
      postalCode: '101',
      streetName: 'Borgartún',
      city: 'Reykjavík',
    },
  }

  const parentBWithContactInfo = {
    ...parentB,
    phoneNumber: '222-1111',
    email: 'email2@email2.is',
  }

  const child = {
    fullName: 'child',
    nationalId: '1234567890',
    otherParent: parentB,
  }

  const parentA = {
    nationalId: '0113215029',
    fullName: 'Test name',
    children: [child],
  }

  const parentAWithContactInfo = {
    ...parentA,
    phoneNumber: '111-2222',
    email: 'email@email.is',
  }

  const createApplication = (answers?: object, typeId?: string) =>
    ({
      id: applicationId,
      state: 'draft',
      applicant: parentA.nationalId,
      assignees: [],
      typeId: typeId ?? ApplicationTypes.CHILDREN_RESIDENCE_CHANGE_V2,
      modified: new Date(),
      created: new Date(),
      attachments: {
        key: `https://s3.amazonaws.com/${bucket}/${applicationId}/key-name`,
      },
      answers: answers ?? {
        useMocks: 'no',
        selectedChildren: [child.nationalId],
        parentA: {
          phoneNumber: parentAWithContactInfo.phoneNumber,
          email: parentAWithContactInfo.email,
        },
        parentB: {
          email: parentBWithContactInfo.email,
          phoneNumber: parentBWithContactInfo.phoneNumber,
        },
        expiry: 'permanent',
      },
      externalData: {
        nationalRegistry: {
          data: { ...parentA },
          status: 'success',
          date: new Date().toISOString(),
        },
        childrenCustodyInformation: {
          data: [child],
          status: 'success',
          date: new Date().toISOString(),
        },
      },
    } as unknown as Application)

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [
        LoggingModule,
        SigningModule,
        AwsModule,
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            signingModuleConfig,
            ApplicationFilesConfig,
            FileStorageConfig,
          ],
        }),
      ],
      providers: [FileService],
    }).compile()

    s3Service = module.get(S3Service)

    jest
      .spyOn(s3Service, 'getFileContent')
      .mockImplementation(() => Promise.resolve('body'))

    jest.spyOn(s3Service, 'fileExists').mockResolvedValue(false)

    jest
      .spyOn(s3Service, 'uploadFile')
      .mockImplementation(() => Promise.resolve('url'))

    jest
      .spyOn(s3Service, 'getPresignedUrl')
      .mockImplementation(() => Promise.resolve('url'))

    signingService = module.get(SigningService)

    jest
      .spyOn(signingService, 'requestSignature')
      .mockImplementation(() =>
        Promise.resolve(signingServiceRequestSignatureResponse),
      )

    jest
      .spyOn(s3Service, 'deleteObject')
      .mockImplementation(() => Promise.resolve())

    service = module.get(FileService)
  })

  it('should be defined', () => {
    expect(service).toBeTruthy()
  })

  it('Should properly delete a file from s3', async () => {
    const application = createApplication()
    const result = await service.deleteAttachmentsForApplication(application)
    expect(s3Service.deleteObject).toHaveBeenCalled()
    expect(result).toEqual({
      failed: {},
      success: true,
      deleted: 1,
    })
  })

  it('signs only an attachment under the application prefix', async () => {
    await expect(
      service.getAttachmentPresignedURL(
        applicationId,
        'key',
        `https://s3.amazonaws.com/${bucket}/${applicationId}/key-name`,
      ),
    ).resolves.toEqual({ url: 'url' })
    expect(s3Service.getPresignedUrl).toHaveBeenCalledWith({
      bucket,
      key: `${applicationId}/key-name`,
    })
  })

  it('rejects an attachment URL in the attachment bucket under another application', async () => {
    await expect(
      service.getAttachmentPresignedURL(
        applicationId,
        'key',
        `https://s3.amazonaws.com/${bucket}/victim-application/key-name`,
      ),
    ).rejects.toThrow('does not belong to this application')
    expect(s3Service.getPresignedUrl).not.toHaveBeenCalled()
  })

  it('rejects an attachment URL in a foreign bucket', async () => {
    await expect(
      service.getAttachmentPresignedURL(
        applicationId,
        'key',
        `https://s3.amazonaws.com/other-bucket/${applicationId}/key-name`,
      ),
    ).rejects.toThrow('unsupported S3 bucket')
    expect(s3Service.getPresignedUrl).not.toHaveBeenCalled()
  })

  it('rejects a path traversal key', async () => {
    await expect(
      service.getAttachmentPresignedURL(
        applicationId,
        'key',
        `https://s3.amazonaws.com/${bucket}/${applicationId}/../victim/key-name`,
      ),
    ).rejects.toThrow()
  })

  it('does not delete an attachment in the attachment bucket under another application', async () => {
    const application = createApplication()
    application.attachments = {
      forged: `https://s3.amazonaws.com/${bucket}/victim-application/key-name`,
    }

    const result = await service.deleteAttachmentsForApplication(application)

    expect(s3Service.deleteObject).not.toHaveBeenCalled()
    expect(result).toEqual({
      failed: { forged: application.attachments.forged },
      success: false,
      deleted: 0,
    })
  })

  it('accepts an upload-bucket attachment only when its key matches the attachment id', () => {
    const uploadBucket = 'island-is-dev-upload-api'
    const key = '00000000-0000-4000-8000-000000000000_invoice.pdf'
    expect(() =>
      service.validateAttachment(
        applicationId,
        key,
        `https://s3.amazonaws.com/${uploadBucket}/${key}`,
      ),
    ).not.toThrow()
    expect(() =>
      service.validateAttachment(
        applicationId,
        'different-key',
        `https://s3.amazonaws.com/${uploadBucket}/${key}`,
      ),
    ).toThrow('Upload attachment key must match the attachment id')
  })
})
