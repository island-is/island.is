import { NotificationCommands } from '@island.is/form-system/shared'
import { ConfigType, XRoadConfig } from '@island.is/nest/config'
import { Logger } from '@island.is/logging'
import { createEnhancedFetch } from '@island.is/clients/middlewares'
import { AuthService } from './auth.service'
import { NotifyService } from './notify.service'

jest.mock('@island.is/clients/middlewares', () => ({
  createEnhancedFetch: jest.fn(),
}))

describe('NotifyService.sendNotification', () => {
  const originalEnvironmentName = process.env.name

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
  })

  afterEach(() => {
    if (originalEnvironmentName === undefined) {
      delete process.env.name
    } else {
      process.env.name = originalEnvironmentName
    }
    jest.restoreAllMocks()
  })

  it.each([
    [undefined, NotificationCommands.POPULATE, true],
    ['local', NotificationCommands.VALIDATE, true],
    ['dev', NotificationCommands.POPULATE, false],
    ['staging', NotificationCommands.VALIDATE, false],
    ['prod', NotificationCommands.POPULATE, false],
    ['local', NotificationCommands.SUBMIT, false],
  ] as const)(
    'logs %s environment %s requests only locally, without authentication secrets',
    async (environmentName, command, shouldLog) => {
      if (environmentName === undefined) {
        delete process.env.name
      } else {
        process.env.name = environmentName
      }
      const fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true, population: { items: [] } }),
      })
      jest.mocked(createEnhancedFetch).mockReturnValue(fetch)
      const service = new NotifyService(
        {
          getAccessToken: jest.fn().mockResolvedValue({
            accessToken: 'test-access-token',
            audkenni: 'test-audkenni',
          }),
        } as unknown as AuthService,
        {
          xRoadBasePath: 'https://xroad.example/',
          xRoadClient: 'client',
        } as ConfigType<typeof XRoadConfig>,
        {
          warn: jest.fn(),
          error: jest.fn(),
          info: jest.fn(),
        } as unknown as Logger,
      )
      const notification = {
        applicationId: 'application-id',
        nationalId: '',
        actorNationalId: '',
        organizationNationalId: '',
        slug: 'form-slug',
        isTest: true,
        command,
        fields: [
          {
            identifier: 'previous-answer',
            screenIdentifier: 'previous-screen',
            fieldType: 'TEXTBOX',
            values: [{ order: 0, json: { text: 'Saved answer' } }],
          },
        ],
      }

      await service.sendNotification(notification, 'external-service')

      if (shouldLog) {
        expect(console.log).toHaveBeenCalledWith(
          `Form system ${command} request to https://xroad.example/external-service:`,
          JSON.stringify({ notification }, null, 2),
        )
        expect(
          JSON.stringify(jest.mocked(console.log).mock.calls),
        ).not.toContain('test-access-token')
        expect(
          JSON.stringify(jest.mocked(console.log).mock.calls),
        ).not.toContain('test-audkenni')
      } else {
        expect(console.log).not.toHaveBeenCalled()
      }
      expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
        notification,
        audkenni: 'test-audkenni',
      })
    },
  )

  it('logs the field identifier when POPULATE returns HTTP 200 with success=false', async () => {
    jest.mocked(createEnhancedFetch).mockReturnValue(
      jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: false,
          population: { items: [] },
        }),
      }),
    )
    const logger = { warn: jest.fn(), error: jest.fn(), info: jest.fn() }
    const service = new NotifyService(
      {
        getAccessToken: jest.fn().mockResolvedValue({}),
      } as unknown as AuthService,
      {
        xRoadBasePath: 'https://xroad.example/',
        xRoadClient: 'client',
      } as ConfigType<typeof XRoadConfig>,
      logger as unknown as Logger,
    )

    await expect(
      service.sendNotification(
        {
          applicationId: 'application-id',
          nationalId: '',
          actorNationalId: '',
          organizationNationalId: '',
          slug: 'form-slug',
          isTest: true,
          command: NotificationCommands.POPULATE,
          fieldIdentifier: 'documents',
        },
        'external-service',
      ),
    ).resolves.toEqual({ operationSuccessful: false })
    expect(logger.warn).toHaveBeenCalledWith(
      'form system population rejected',
      expect.objectContaining({ fieldIdentifier: 'documents' }),
    )
  })

  it.each([
    { xRoadBasePath: '', xRoadClient: 'client' },
    { xRoadBasePath: 'https://xroad.example/', xRoadClient: '' },
    { xRoadBasePath: '', xRoadClient: '' },
  ])(
    'returns an unsuccessful response for missing configuration %j',
    async (config) => {
      const authService = { getAccessToken: jest.fn() }
      const logger = { error: jest.fn() }
      const service = new NotifyService(
        authService as unknown as AuthService,
        config as ConfigType<typeof XRoadConfig>,
        logger as unknown as Logger,
      )
      const enhancedFetch = jest.fn()
      service.enhancedFetch = enhancedFetch

      await expect(
        service.sendNotification(
          {
            applicationId: 'application-id',
            nationalId: '',
            actorNationalId: '',
            organizationNationalId: '',
            slug: 'form-slug',
            isTest: true,
            command: NotificationCommands.VALIDATE,
          },
          'external-service',
        ),
      ).resolves.toEqual({ operationSuccessful: false })

      expect(authService.getAccessToken).not.toHaveBeenCalled()
      expect(enhancedFetch).not.toHaveBeenCalled()
      expect(logger.error).toHaveBeenCalledWith(
        'form system notification configuration missing',
        expect.objectContaining({
          missingXRoadBase: !config.xRoadBasePath,
          missingXRoadClient: !config.xRoadClient,
          datadogEvent: 'form_system_notification_send_failed',
        }),
      )
    },
  )
})
