import { Test, TestingModule } from '@nestjs/testing'
import { ApplicationActionService } from './application-action.service'
import { LoggingModule, LOGGER_PROVIDER } from '@island.is/logging'
import { IntlService } from '@island.is/cms-translations'
import { TemplateApiActionRunner } from './tools/templateApiActionRunner.service'
import { ApplicationService } from '@island.is/application/api/core'
import { HistoryService } from '@island.is/application/api/history'
import { FeatureFlagService } from '@island.is/nest/feature-flags'
import {
  createApplicationTemplate,
  createApplication,
} from '@island.is/application/testing'
import {
  DefaultEvents,
  TemplateApi,
  defineTemplateApi,
} from '@island.is/application/types'

describe('ApplicationActionService', () => {
  const application = createApplication()
  let service: ApplicationActionService
  let mockIntlService: any
  let mockTemplateApiActionRunner: any
  let mockApplicationService: any
  let mockHistoryService: any
  let mockFeatureFlagService: any
  let logger: { info: jest.SpyInstance; error: jest.SpyInstance }

  beforeEach(async () => {
    mockIntlService = {
      useIntl: jest.fn().mockResolvedValue({ formatMessage: jest.fn() }),
    }

    mockTemplateApiActionRunner = {
      run: jest.fn().mockResolvedValue({
        ...application,
        externalData: {
          ...application.externalData,
          someDataId: {
            data: {},
            date: new Date(),
            status: 200,
          },
        },
        hasError: false,
      }),
    }

    mockApplicationService = {
      clearNonces: jest.fn().mockResolvedValue({}),
      updateApplicationState: jest
        .fn()
        .mockResolvedValue({ updatedApplication: {} }),
      cancelScheduledNotifications: jest.fn().mockResolvedValue([0]),
      createScheduledNotifications: jest.fn().mockResolvedValue([]),
    }

    mockHistoryService = {
      saveStateTransition: jest.fn().mockResolvedValue({}),
    }

    mockFeatureFlagService = {
      getValue: jest.fn().mockResolvedValue(false),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApplicationActionService,
        { provide: IntlService, useValue: mockIntlService },
        {
          provide: TemplateApiActionRunner,
          useValue: mockTemplateApiActionRunner,
        },
        { provide: ApplicationService, useValue: mockApplicationService },
        { provide: HistoryService, useValue: mockHistoryService },
        { provide: FeatureFlagService, useValue: mockFeatureFlagService },
      ],
      imports: [LoggingModule],
    }).compile()

    service = module.get<ApplicationActionService>(ApplicationActionService)
    const moduleLogger = module.get(LOGGER_PROVIDER)
    logger = {
      // The logger is a shared module-level instance, so a repeated spyOn
      // returns the same spy and keeps calls from earlier tests: clear them.
      info: jest.spyOn(moduleLogger, 'info').mockClear().mockImplementation(),
      error: jest.spyOn(moduleLogger, 'error').mockClear().mockImplementation(),
    }
  })

  it('should be defined', () => {
    expect(service).toBeDefined()
  })

  describe('performActionOnApplication', () => {
    const baseApi: TemplateApi = defineTemplateApi({
      action: 'someAction',
      externalDataId: 'someDataId',
    })

    const template = createApplicationTemplate()

    beforeEach(() => {
      // Reset the mock calls for clarity in each test
      mockTemplateApiActionRunner.run.mockClear()
    })

    it('should filter out actions with a different triggerEvent', async () => {
      const submitApi = baseApi.configure({
        triggerEvent: DefaultEvents.SUBMIT,
      })
      const abortApi = baseApi.configure({
        triggerEvent: DefaultEvents.ABORT,
        externalDataId: 'someOtherDataId',
      })
      const apis = [submitApi, abortApi]

      await service.performActionOnApplication(
        application,
        template,
        {} as any,
        apis,
        'en',
        DefaultEvents.SUBMIT,
      )

      expect(mockTemplateApiActionRunner.run).toHaveBeenCalledWith(
        expect.anything(),
        [submitApi],
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should trigger actions with no defined triggerEvent', async () => {
      const apis = [baseApi]

      await service.performActionOnApplication(
        application,
        template,
        {} as any,
        apis,
        'en',
        DefaultEvents.SUBMIT,
      )

      expect(mockTemplateApiActionRunner.run).toHaveBeenCalledWith(
        expect.anything(),
        apis,
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should trigger actions with matching triggerEvent', async () => {
      const apis = [baseApi.configure({ triggerEvent: DefaultEvents.PAYMENT })]

      await service.performActionOnApplication(
        application,
        template,
        {} as any,
        apis,
        'en',
        DefaultEvents.PAYMENT,
      )

      expect(mockTemplateApiActionRunner.run).toHaveBeenCalledWith(
        expect.anything(),
        apis,
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should not trigger actions with non-matching triggerEvent', async () => {
      const apis = [baseApi.configure({ triggerEvent: DefaultEvents.ASSIGN })]

      await service.performActionOnApplication(
        application,
        template,
        {} as any,
        apis,
        'en',
        DefaultEvents.EDIT,
      )

      expect(mockTemplateApiActionRunner.run).not.toHaveBeenCalled()
    })

    it('should return early if no apis are left', async () => {
      const result = await service.performActionOnApplication(
        application,
        template,
        {} as any,
        [],
        'en',
        'event',
      )

      expect(result).toEqual({
        updatedApplication: application,
        hasError: false,
      })
    })
  })

  describe('changeState', () => {
    it('should return error if application update fails', async () => {
      mockApplicationService.updateApplicationState.mockRejectedValueOnce(
        new Error('Update failed'),
      )

      const result = await service.changeState(
        createApplication(),
        createApplicationTemplate(),
        'SUBMIT',
        {} as any,
        'en',
      )

      expect(result).toEqual({
        hasChanged: false,
        hasError: true,
        application: result.application,
        error: 'Could not update application',
      })
    })

    it('should log a single structured line on success', async () => {
      const app = createApplication()
      await service.changeState(
        app,
        createApplicationTemplate(),
        'SUBMIT',
        {} as any,
        'en',
      )

      const calls = logger.info.mock.calls.filter(([message]) =>
        String(message).startsWith('Application state change'),
      )
      expect(calls).toHaveLength(1)
      expect(calls[0][0]).toBe('Application state change success')
      expect(calls[0][1]).toMatchObject({
        applicationId: app.id,
        event: 'SUBMIT',
        fromState: app.state,
        outcome: 'success',
      })
      expect(typeof calls[0][1].toState).toBe('string')
      expect(typeof calls[0][1].durationMs).toBe('number')
    })

    it('should log the attempted toState and failed step when persisting fails', async () => {
      mockApplicationService.updateApplicationState.mockRejectedValueOnce(
        new Error('Update failed'),
      )

      await service.changeState(
        createApplication(),
        createApplicationTemplate(),
        'SUBMIT',
        {} as any,
        'en',
      )

      expect(logger.error).toHaveBeenCalledWith(
        'Application state change error',
        expect.objectContaining({
          outcome: 'error',
          failedStep: 'persist',
          error: 'Could not update application',
          toState: expect.any(String),
        }),
      )
    })

    it('should only list the actions that match the event in the log', async () => {
      const submitApi = defineTemplateApi({
        action: 'someAction',
        externalDataId: 'someDataId',
      }).configure({ triggerEvent: DefaultEvents.SUBMIT })
      const abortApi = defineTemplateApi({
        action: 'abortAction',
        externalDataId: 'abortData',
      }).configure({ triggerEvent: DefaultEvents.ABORT })

      const template = createApplicationTemplate()
      const app = createApplication({ state: 'draft' })
      ;(template.stateMachineConfig.states.draft.meta as any).onExit = [
        submitApi,
        abortApi,
      ]

      await service.changeState(app, template, 'SUBMIT', {} as any, 'en')

      const call = logger.info.mock.calls.find(([message]) =>
        String(message).startsWith('Application state change'),
      )
      expect(call?.[1].onExitActions).toEqual(['someAction'])
    })

    it('should log the failed step and rethrow when clearing nonces fails', async () => {
      const failure = new Error('Nonce cleanup failed')
      mockApplicationService.clearNonces.mockRejectedValueOnce(failure)

      await expect(
        service.changeState(
          createApplication(),
          createApplicationTemplate(),
          'SUBMIT',
          {} as any,
          'en',
        ),
      ).rejects.toBe(failure)

      expect(logger.error).toHaveBeenCalledWith(
        'Application state change error',
        expect.objectContaining({
          failedStep: 'clearNonces',
          error: 'Nonce cleanup failed',
          toState: null,
        }),
      )
    })

    it('should log and rethrow when the event is invalid for the state', async () => {
      await expect(
        service.changeState(
          createApplication(),
          createApplicationTemplate(),
          'NOT_AN_EVENT',
          {} as any,
          'en',
        ),
      ).rejects.toThrow()

      expect(logger.error).toHaveBeenCalledWith(
        'Application state change error',
        expect.objectContaining({
          event: 'NOT_AN_EVENT',
          failedStep: 'transition',
          toState: null,
        }),
      )
    })
  })
})
