import { BadRequestException } from '@nestjs/common'
import { BulkMileageService } from './bulkMileage.service'

describe('BulkMileageService upload key ownership', () => {
  const user = { nationalId: '0202303333' } as never
  const fileStorageService = {
    generatePresignedPost: jest.fn(),
    getObjectUrl: jest.fn(),
    generateSignedUrl: jest.fn(),
  }
  const service = new BulkMileageService(
    {} as never,
    { useIntl: jest.fn().mockResolvedValue({ formatMessage: jest.fn() }) } as never,
    fileStorageService as never,
    { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() } as never,
  )

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('creates upload URLs under the caller national id prefix', async () => {
    fileStorageService.generatePresignedPost.mockResolvedValue({
      url: 'https://upload.example',
      fields: { key: '0202303333/file.csv' },
    })

    await expect(service.createUploadUrl(user, 'cars.csv')).resolves.toEqual({
      url: 'https://upload.example',
      fields: { key: '0202303333/file.csv' },
    })
    expect(fileStorageService.generatePresignedPost).toHaveBeenCalledWith(
      'cars.csv',
      '0202303333/',
    )
  })

  it.each([
    'victim-upload_uuid-company-mileage.csv',
    '0202303333/../victim-upload_uuid-company-mileage.csv',
    '0202303333/victim/../other.csv',
    's3://island-is-prod-upload-api/0202303333/file.csv',
    '/0202303333/file.csv',
  ])('rejects a bulk mileage key outside the caller prefix: %s', async (fileUrl) => {
    await expect(
      service.postBulkMileageFile(user, {
        originCode: 'ISLAND.IS',
        fileUrl,
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    expect(fileStorageService.getObjectUrl).not.toHaveBeenCalled()
  })
})
