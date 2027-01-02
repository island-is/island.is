import type { User } from '@island.is/auth-nest-tools'
import { FileStorageService } from '@island.is/file-storage'
import { Logger, LOGGER_PROVIDER } from '@island.is/logging'
import { S3Service } from '@island.is/nest/aws'
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { ConfigType } from '@nestjs/config'
import { InjectModel } from '@nestjs/sequelize'
import { Value } from '../applications/models/value.model'
import { FileConfig } from './file.config'
import { Sequelize } from 'sequelize-typescript'
import { Transaction } from 'sequelize'
import { Application } from '../applications/models/application.model'

@Injectable()
export class FileService {
  constructor(
    @Inject(FileConfig.KEY)
    private readonly config: ConfigType<typeof FileConfig>,
    private readonly s3Service: S3Service,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    private readonly fileStorageService: FileStorageService,
    @InjectModel(Value)
    private readonly valueModel: typeof Value,
    @InjectModel(Application)
    private readonly applicationModel: typeof Application,
    private readonly sequelize: Sequelize,
  ) {}

  private doesUserOwnApplication(
    application: Application,
    user: User,
  ): boolean {
    return (
      application.nationalId === user.nationalId &&
      application.actorNationalId ===
        (user.actor?.nationalId ?? user.nationalId)
    )
  }

  private getStoredFileKeys(json: unknown): string[] {
    let parsed = json
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed)
      } catch {
        return []
      }
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return []
    }
    const existingKeys =
      's3Key' in parsed ? parsed.s3Key : undefined
    if (Array.isArray(existingKeys)) {
      return existingKeys.filter((key): key is string => typeof key === 'string')
    }
    return typeof existingKeys === 'string' ? [existingKeys] : []
  }

  async fileExists(key: string): Promise<boolean> {
    return await this.fileStorageService.fileExists(key)
  }

  async uploadFile(
    fieldId: string,
    sourceKey: string,
    valueId: string,
    user: User,
  ): Promise<void> {
    const targetBucket = this.config.bucket
    if (!targetBucket) {
      this.logger.error('❌ No destination bucket configured')
      return
    }

    let attempts = 0

    while (attempts < 5) {
      const exists = await this.fileExists(sourceKey)
      this.logger.info(`Starting attempt ${attempts + 1}`)
      if (exists) {
        let applicationId = ''
        let key = ''
        let isTest: boolean | undefined
        try {
          await this.sequelize.transaction(async (transaction) => {
            const value = await this.valueModel.findByPk(valueId, {
              transaction,
              lock: transaction.LOCK.UPDATE, // row-level lock
            })

            if (!value) {
              throw new Error(`Value with PK: ${valueId} not found`)
            }

            if (value.fieldId !== fieldId) {
              throw new BadRequestException(
                `Field ${fieldId} does not match value ${valueId}`,
              )
            }

            applicationId = value.applicationId
            key = `${applicationId}/${sourceKey}`

            const application = await this.applicationModel.findByPk(
              applicationId,
              { transaction },
            )
            if (!application) {
              throw new NotFoundException(
                `Application with id '${applicationId}' not found`,
              )
            }
            if (!this.doesUserOwnApplication(application, user)) {
              throw new ForbiddenException(
                `User does not have permission to modify value '${valueId}'`,
              )
            }
            isTest = application.isTest

            const res =
              await this.fileStorageService.copyObjectFromUploadBucket(
                sourceKey,
                targetBucket,
                key,
              )
            this.logger.info(`result: ${res}`)

            const existingKeys = value.json?.s3Key
            const currentKeys = Array.isArray(existingKeys) ? existingKeys : []

            // avoid duplicates on retries
            const updatedKeys = currentKeys.includes(key)
              ? currentKeys
              : [...currentKeys, key]

            value.json = {
              ...(value.json ?? {}),
              s3Key: updatedKeys,
            }

            await value.save({ transaction })
          })

          this.logger.info('form system file uploaded', {
            applicationId,
            key,
            fieldId,
            valueId,
            isTest,
            datadogEvent: 'form_system_file_uploaded',
          })

          return
        } catch (error) {
          this.logger.error('form system file upload failed', {
            applicationId,
            key,
            fieldId,
            valueId,
            isTest,
            datadogEvent: 'form_system_file_upload_failed',
            error,
          })
          throw error
        }
      }

      attempts++
      if (!exists) {
        this.logger.warn(
          `File ${sourceKey} not found in upload bucket. Retrying in 2 seconds...`,
        )
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
    }

    this.logger.info(`Upload job added to queue for key ${sourceKey}`)
  }

  async getFile(key: string): Promise<string | undefined> {
    this.logger.info(`Fetching file ${key}`)

    if (!key) {
      throw new Error('Key must be provided for fetching file')
    }

    const bucket = this.config.bucket
    if (!bucket) {
      throw new Error('S3 bucket not configured')
    }

    try {
      const file = await this.s3Service.getFileContent(
        { bucket, key },
        'base64',
      )
      if (file === null || file === undefined) {
        this.logger.warn(`File ${key} not found in bucket ${bucket}`)
        throw new NotFoundException(`File with key ${key} not found`)
      }
      return file
    } catch (error) {
      this.logger.error('Error fetching file content from S3', error)
      throw error
    }
  }

  async deleteFileFromStorage(key: string): Promise<void> {
    if (!key) {
      throw new Error('Key must be provided for deletion')
    }

    const bucket = this.config.bucket
    if (!bucket) {
      throw new Error('S3 bucket not configured')
    }

    this.logger.info(`Deleting file ${key}`)

    try {
      const deleted = await this.s3Service.deleteObject({ bucket, key })
      if (!deleted) {
        throw new Error(`Failed to delete file '${key}' from S3`)
      }
      this.logger.info(`Successfully deleted file ${key}`)
    } catch (error) {
      this.logger.error('Error deleting file from S3', error)
      throw error
    }
  }

  async deleteFile(
    key: string,
    valueId: string,
    transaction?: Transaction,
    user?: User,
  ): Promise<void> {
    if (!key || !valueId) {
      throw new Error('Key and valueId must be provided for deletion')
    }

    try {
      const value = await this.valueModel.findByPk(valueId, { transaction })
      if (!value) {
        throw new NotFoundException(`Value with id '${valueId}' not found`)
      }

      if (user) {
        const application = await this.applicationModel.findByPk(
          value.applicationId,
          { transaction },
        )
        if (!application) {
          throw new NotFoundException(
            `Application with id '${value.applicationId}' not found`,
          )
        }
        if (!this.doesUserOwnApplication(application, user)) {
          throw new ForbiddenException(
            `User does not have permission to delete files from value '${valueId}'`,
          )
        }
      }

      if (!this.getStoredFileKeys(value.json).includes(key)) {
        throw new BadRequestException(
          `File key '${key}' does not belong to value '${valueId}'`,
        )
      }

      await this.deleteFileFromStorage(key)
      await this.removeFileReference(key, valueId, transaction)
    } catch (error) {
      this.logger.error('Error deleting file from S3', error)
      throw error
    }
  }

  async removeFileReference(
    key: string,
    valueId: string,
    transaction?: Transaction,
  ): Promise<void> {
    const value = await this.valueModel.findByPk(valueId, { transaction })
    if (value) {
      let json: unknown = value.json ?? {}
      if (typeof json === 'string') {
        try {
          json = JSON.parse(json)
        } catch (error) {
          this.logger.error('Error parsing file value JSON', { valueId, error })
          throw error
        }
      }
      if (typeof json !== 'object' || json === null || Array.isArray(json)) {
        const error = new Error('File value JSON must be an object')
        this.logger.error('Error parsing file value JSON', { valueId, error })
        throw error
      }
      const existingKeys = 's3Key' in json ? json.s3Key : undefined
      const keys = Array.isArray(existingKeys)
        ? existingKeys
        : typeof existingKeys === 'string'
        ? [existingKeys]
        : []
      value.json = {
        ...json,
        s3Key: keys.filter((k) => k !== key),
      }

      if (transaction) await value.save({ transaction })
      else await value.save()

      this.logger.info(`Cleared s3Key for valueId ${valueId}`)
    } else {
      this.logger.warn(`Value with id ${valueId} not found`)
    }
  }
}
