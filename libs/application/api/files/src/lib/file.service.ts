import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import type { ConfigType } from '@nestjs/config'
import { Application } from '@island.is/application/api/core'
import { FileStorageConfig } from '@island.is/file-storage'
import { S3Service } from '@island.is/nest/aws'
import AmazonS3URI from 'amazon-s3-uri'
import { LOGGER_PROVIDER } from '@island.is/logging'
import type { Logger } from '@island.is/logging'
import { ApplicationFilesConfig } from './files.config'

export interface AttachmentMetaData {
  s3key: string
  key: string
  bucket: string
  value: string
}

export interface AttachmentDeleteResult {
  failed: { [key: string]: string }
  success: boolean
  deleted: number
}

@Injectable()
export class FileService {
  constructor(
    @Inject(LOGGER_PROVIDER)
    private logger: Logger,
    private readonly s3Service: S3Service,
    @Inject(ApplicationFilesConfig.KEY)
    private readonly config: ConfigType<typeof ApplicationFilesConfig>,
    @Inject(FileStorageConfig.KEY)
    private readonly fileStorageConfig: ConfigType<typeof FileStorageConfig>,
  ) {}

  private parseAttachmentUrl(url: string): { bucket: string; key: string } {
    try {
      const { bucket, key } = AmazonS3URI(url)
      if (!bucket || !key) {
        throw new Error('Missing bucket or key')
      }
      return { bucket, key }
    } catch {
      throw new BadRequestException('Invalid attachment S3 URL')
    }
  }

  private assertSafeKey(key: string): void {
    if (
      !key ||
      key.startsWith('/') ||
      key.endsWith('/') ||
      key.includes('\\') ||
      key.includes('//') ||
      key
        .split('/')
        .some((segment) => segment === '' || segment === '.' || segment === '..')
    ) {
      throw new BadRequestException('Invalid attachment S3 key')
    }
  }

  private validateAttachmentLocation(
    applicationId: string,
    attachmentKey: string,
    url: string,
  ): { bucket: string; key: string } {
    const { bucket, key } = this.parseAttachmentUrl(url)
    this.assertSafeKey(key)

    if (bucket === this.config.attachmentBucket) {
      if (!key.startsWith(`${applicationId}/`)) {
        throw new BadRequestException(
          'Attachment key does not belong to this application',
        )
      }
      return { bucket, key }
    }

    if (bucket === this.fileStorageConfig.uploadBucket) {
      if (key.includes('/') || key !== attachmentKey) {
        throw new BadRequestException(
          'Upload attachment key must match the attachment id',
        )
      }
      return { bucket, key }
    }

    if (bucket === this.config.presignBucket) {
      return { bucket, key }
    }

    throw new BadRequestException(
      'Attachment URL uses an unsupported S3 bucket',
    )
  }

  validateAttachment(
    applicationId: string,
    attachmentKey: string,
    url: string,
  ): void {
    this.validateAttachmentLocation(applicationId, attachmentKey, url)
  }

  async getAttachmentPresignedURL(
    applicationId: string,
    attachmentKey: string,
    fileName: string,
  ) {
    const { bucket, key } = this.validateAttachmentLocation(
      applicationId,
      attachmentKey,
      fileName,
    )
    const url = await this.s3Service.getPresignedUrl({ bucket, key })
    return { url }
  }

  async deleteAttachmentsForApplication(
    application: Pick<Application, 'id' | 'attachments'>,
  ): Promise<AttachmentDeleteResult> {
    let result: AttachmentDeleteResult = {
      failed: {},
      success: true,
      deleted: 0,
    }

    const applicationAttachments = application.attachments as {
      key: string
      name: string
    }

    const attachments = this.attachmentsToMetaDataArray(applicationAttachments)

    if (attachments) {
      for (const attachment of attachments) {
        const { key, value } = attachment

        try {
          const { bucket, key: s3key } = this.validateAttachmentLocation(
            application.id,
            key,
            value,
          )
          this.logger.info(`Deleting attachment ${s3key} from bucket ${bucket}`)
          await this.s3Service.deleteObject({ bucket, key: s3key })
          result = {
            ...result,
            deleted: (result.deleted += 1),
          }
        } catch (error) {
          this.logger.error(
            `S3 object delete failed for application Id: ${application.id} and attachment key: ${key}`,
            error,
          )

          result = {
            ...result,
            failed: {
              ...result.failed,
              [key]: value,
            },
            success: false,
          }
        }
      }
    }
    return result
  }

  private attachmentsToMetaDataArray(
    attachments: object,
  ): AttachmentMetaData[] {
    const keys: AttachmentMetaData[] = []
    for (const [key, value] of Object.entries(attachments)) {
      keys.push({ key, s3key: '', bucket: '', value })
    }

    return keys
  }
}
