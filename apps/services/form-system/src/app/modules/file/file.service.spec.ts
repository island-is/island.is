import type { User } from '@island.is/auth-nest-tools'
import { Transaction } from 'sequelize'
import { FileService } from './file.service'

describe('FileService deletion', () => {
  const setup = (
    json: { s3Key?: unknown } = { s3Key: ['file-key', 'retained-key'] },
  ) => {
    const value = {
      json,
      save: jest.fn().mockResolvedValue(undefined),
    }
    const valueModel = { findByPk: jest.fn().mockResolvedValue(value) }
    const applicationModel = {
      findByPk: jest.fn().mockResolvedValue({
        nationalId: 'owner',
        actorNationalId: 'owner',
        isTest: false,
      }),
    }
    const s3Service = { deleteObject: jest.fn().mockResolvedValue(true) }
    const logger = { info: jest.fn(), error: jest.fn() }
    const service = Object.assign(Object.create(FileService.prototype), {
      config: { bucket: 'bucket' },
      valueModel,
      applicationModel,
      s3Service,
      logger,
    }) as FileService
    return { service, valueModel, applicationModel, value, s3Service, logger }
  }

  it('deletes archived files without looking up or modifying deleted values', async () => {
    const { service, valueModel, s3Service } = setup()

    await service.deleteFileFromStorage('file-key')

    expect(s3Service.deleteObject).toHaveBeenCalledWith({
      bucket: 'bucket',
      key: 'file-key',
    })
    expect(valueModel.findByPk).not.toHaveBeenCalled()
  })

  it('logs and propagates storage deletion errors', async () => {
    const { service, s3Service, logger } = setup()
    const error = new Error('Storage unavailable')
    s3Service.deleteObject.mockRejectedValue(error)

    await expect(service.deleteFileFromStorage('file-key')).rejects.toThrow(
      error,
    )

    expect(logger.error).toHaveBeenCalledWith(
      'Error deleting file from S3',
      error,
    )
  })

  it('continues removing the value reference for ordinary file deletion', async () => {
    const { service, value } = setup()

    await service.deleteFile('file-key', 'value-id')

    expect(value.json.s3Key).toEqual(['retained-key'])
    expect(value.save).toHaveBeenCalledWith()
  })

  it('retains the file reference and propagates a false storage deletion result', async () => {
    const { service, valueModel, value, s3Service, logger } = setup()
    s3Service.deleteObject.mockResolvedValue(false)

    await expect(service.deleteFile('file-key', 'value-id')).rejects.toThrow(
      "Failed to delete file 'file-key' from S3",
    )

    expect(logger.error).toHaveBeenCalled()
    expect(valueModel.findByPk).toHaveBeenCalledWith('value-id', {
      transaction: undefined,
    })
    expect(value.save).not.toHaveBeenCalled()
    expect(value.json.s3Key).toEqual(['file-key', 'retained-key'])
  })

  it('removes references transactionally without deleting stored files', async () => {
    const { service, valueModel, value, s3Service } = setup()
    const transaction: Transaction = Object.create(Transaction.prototype)

    await service.removeFileReference('file-key', 'value-id', transaction)

    expect(valueModel.findByPk).toHaveBeenCalledWith('value-id', {
      transaction,
    })
    expect(value.json.s3Key).toEqual(['retained-key'])
    expect(value.save).toHaveBeenCalledWith({ transaction })
    expect(s3Service.deleteObject).not.toHaveBeenCalled()
  })

  it.each([
    { storedKeys: ['file-key', 'retained-key'], expected: ['retained-key'] },
    { storedKeys: 'file-key', expected: [] },
  ])(
    'preserves stringified JSON metadata when removing $storedKeys',
    async ({ storedKeys, expected }) => {
      const { service, valueModel, s3Service } = setup()
      const metadata = { fileName: 'document.pdf', custom: { retained: true } }
      const value = {
        json: JSON.stringify({ ...metadata, s3Key: storedKeys }),
        save: jest.fn().mockResolvedValue(undefined),
      }
      valueModel.findByPk.mockResolvedValue(value)
      const transaction: Transaction = Object.create(Transaction.prototype)

      await service.removeFileReference('file-key', 'value-id', transaction)

      expect(value.json).toEqual({ ...metadata, s3Key: expected })
      expect(valueModel.findByPk).toHaveBeenCalledWith('value-id', {
        transaction,
      })
      expect(value.save).toHaveBeenCalledWith({ transaction })
      expect(s3Service.deleteObject).not.toHaveBeenCalled()
    },
  )

  it.each(['{invalid', 'null'])(
    'logs and rejects invalid stringified payload %s without saving',
    async (json) => {
      const { service, valueModel, logger } = setup()
      const value = { json, save: jest.fn() }
      valueModel.findByPk.mockResolvedValue(value)

      await expect(
        service.removeFileReference('file-key', 'value-id'),
      ).rejects.toThrow()

      expect(value.json).toBe(json)
      expect(value.save).not.toHaveBeenCalled()
      expect(logger.error).toHaveBeenCalledWith(
        'Error parsing file value JSON',
        { valueId: 'value-id', error: expect.any(Error) },
      )
    },
  )

  it.each([
    { storedKeys: 'file-key', expected: [] },
    { storedKeys: 'retained-key', expected: ['retained-key'] },
    { storedKeys: undefined, expected: [] },
    { storedKeys: null, expected: [] },
    { storedKeys: 42, expected: [] },
    { storedKeys: { key: 'file-key' }, expected: [] },
  ])(
    'normalizes stored keys $storedKeys before removing a reference',
    async ({ storedKeys, expected }) => {
      const { service, valueModel, value, s3Service } = setup({
        s3Key: storedKeys,
      })
      const transaction: Transaction = Object.create(Transaction.prototype)

      await service.removeFileReference('file-key', 'value-id', transaction)

      expect(value.json.s3Key).toEqual(expected)
      expect(valueModel.findByPk).toHaveBeenCalledWith('value-id', {
        transaction,
      })
      expect(value.save).toHaveBeenCalledWith({ transaction })
      expect(s3Service.deleteObject).not.toHaveBeenCalled()
    },
  )
})

describe('FileService ownership checks', () => {
  const user = (nationalId: string, actorNationalId?: string) =>
    ({ nationalId, actor: actorNationalId ? { nationalId: actorNationalId } : undefined }) as User

  const setupOwned = (overrides?: {
    value?: Record<string, unknown>
    application?: Record<string, unknown>
  }) => {
    const value = {
      id: 'value-id',
      applicationId: 'application-id',
      fieldId: 'field-id',
      json: { s3Key: ['application-id/source-key'] },
      save: jest.fn().mockResolvedValue(undefined),
      ...overrides?.value,
    }
    const application = {
      id: 'application-id',
      nationalId: 'owner',
      actorNationalId: 'owner',
      isTest: false,
      ...overrides?.application,
    }
    const transaction = { LOCK: { UPDATE: 'UPDATE' } }
    const valueModel = { findByPk: jest.fn().mockResolvedValue(value) }
    const applicationModel = {
      findByPk: jest.fn().mockResolvedValue(application),
    }
    const s3Service = { deleteObject: jest.fn().mockResolvedValue(true) }
    const fileStorageService = {
      fileExists: jest.fn().mockResolvedValue(true),
      copyObjectFromUploadBucket: jest.fn().mockResolvedValue(true),
    }
    const sequelize = {
      transaction: jest.fn(async (callback: (transaction: unknown) => unknown) =>
        callback(transaction),
      ),
    }
    const logger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    }
    const service = Object.assign(Object.create(FileService.prototype), {
      config: { bucket: 'bucket' },
      valueModel,
      applicationModel,
      s3Service,
      fileStorageService,
      sequelize,
      logger,
    }) as FileService
    return {
      service,
      value,
      applicationModel,
      s3Service,
      fileStorageService,
    }
  }

  it('rejects upload to another user value', async () => {
    const { service, fileStorageService } = setupOwned()

    await expect(
      service.uploadFile('field-id', 'source-key', 'value-id', user('other')),
    ).rejects.toThrow('does not have permission')

    expect(fileStorageService.copyObjectFromUploadBucket).not.toHaveBeenCalled()
  })

  it('rejects upload when fieldId does not belong to the value', async () => {
    const { service, fileStorageService } = setupOwned({
      value: { fieldId: 'different-field' },
    })

    await expect(
      service.uploadFile('field-id', 'source-key', 'value-id', user('owner')),
    ).rejects.toThrow('does not match value')

    expect(fileStorageService.copyObjectFromUploadBucket).not.toHaveBeenCalled()
  })

  it('allows the owner to upload to their value', async () => {
    const { service, value, fileStorageService } = setupOwned()

    await service.uploadFile(
      'field-id',
      'source-key',
      'value-id',
      user('owner'),
    )

    expect(fileStorageService.copyObjectFromUploadBucket).toHaveBeenCalledWith(
      'source-key',
      'bucket',
      'application-id/source-key',
    )
    expect(value.json.s3Key).toContain('application-id/source-key')
    expect(value.save).toHaveBeenCalled()
  })

  it('rejects deletion for another user value', async () => {
    const { service, s3Service, value } = setupOwned()

    await expect(
      service.deleteFile(
        'application-id/source-key',
        'value-id',
        undefined,
        user('other'),
      ),
    ).rejects.toThrow('does not have permission')

    expect(s3Service.deleteObject).not.toHaveBeenCalled()
    expect(value.json.s3Key).toEqual(['application-id/source-key'])
  })

  it('rejects deletion when the key is not attached to the value', async () => {
    const { service, s3Service, value } = setupOwned()

    await expect(
      service.deleteFile(
        'application-id/other-key',
        'value-id',
        undefined,
        user('owner'),
      ),
    ).rejects.toThrow('does not belong to value')

    expect(s3Service.deleteObject).not.toHaveBeenCalled()
    expect(value.json.s3Key).toEqual(['application-id/source-key'])
  })

  it('allows the owner to delete an attached file key', async () => {
    const { service, s3Service, value } = setupOwned()

    await service.deleteFile(
      'application-id/source-key',
      'value-id',
      undefined,
      user('owner'),
    )

    expect(s3Service.deleteObject).toHaveBeenCalledWith({
      bucket: 'bucket',
      key: 'application-id/source-key',
    })
    expect(value.json.s3Key).toEqual([])
  })
})
