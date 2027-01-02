import { DirectorateOfLabourService } from './directorate-of-labour.service'

describe('DirectorateOfLabourService.getApplicationInfo', () => {
  const logger = { debug: jest.fn(), error: jest.fn(), warn: jest.fn() }
  const repository = { getApplicationInfo: jest.fn() }
  const application = {
    applicationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    nationalRegisteryId: '0101302222',
    email: 'victim@example.test',
    phoneNumber: '555-1111',
    periods: [],
  }

  const setup = () => {
    const service = new DirectorateOfLabourService(
      logger as never,
      repository as never,
    )
    repository.getApplicationInfo.mockResolvedValue(application)
    return service
  }

  it('returns an application whose national registry id matches the caller', async () => {
    const service = setup()

    await expect(
      service.getApplicationInfo(application.applicationId, {
        nationalId: '0101302222',
      }),
    ).resolves.toEqual(application)
  })

  it('returns null when the application belongs to another person', async () => {
    const service = setup()

    await expect(
      service.getApplicationInfo(application.applicationId, {
        nationalId: '0202303333',
      }),
    ).resolves.toBeNull()
  })

  it('allows the authenticated actor national id', async () => {
    const service = setup()

    await expect(
      service.getApplicationInfo(application.applicationId, {
        nationalId: '0202303333',
        actor: { nationalId: '0101302222' },
      } as never),
    ).resolves.toEqual(application)
  })
})
