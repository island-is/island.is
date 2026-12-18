import {
  getApplicationNameTranslationString,
  getApplicationStatisticsNameTranslationString,
  getPaymentStatusForAdmin,
  handleScheduledNotifications,
  handleDeadlineNotifications,
  isHiddenFromApplicationSystemOverview,
  removeObjectWithKeyFromAnswers,
} from './application'
import {
  createApplication,
  createApplicationTemplate,
} from '@island.is/application/testing'
import { DefaultStateLifeCycle } from '@island.is/application/core'
import {
  Application as ApplicationModel,
  ApplicationService,
  NotificationStatus,
  ScheduledNotification,
} from '@island.is/application/api/core'
import { Test } from '@nestjs/testing'
import { getModelToken } from '@nestjs/sequelize'
import { Sequelize } from 'sequelize-typescript'
import {
  ScheduledNotificationConfig,
  ApplicationWithAttachments,
} from '@island.is/application/types'
import { FeatureFlagService, Features } from '@island.is/nest/feature-flags'
import { User } from '@island.is/auth-nest-tools'
import { IntlService } from '@island.is/cms-translations'

jest.mock('@island.is/application/template-loader', () => ({
  getApplicationTranslationNamespaces: jest.fn().mockResolvedValue([]),
}))

describe('Testing utility functions for applications', () => {
  describe('getPaymentStatusForAdmin', () => {
    it('Should return unpaid when not fulfilled and payment created date defined', () => {
      expect(
        getPaymentStatusForAdmin({ fulfilled: false, created: new Date() }),
      ).toEqual('unpaid')
    })

    it('Should return paid when fulfilled and payment created date defined', () => {
      expect(
        getPaymentStatusForAdmin({ fulfilled: true, created: new Date() }),
      ).toEqual('paid')
    })

    it('Should return null when payment object is not defined', () => {
      expect(getPaymentStatusForAdmin(null)).toEqual(null)
    })
  })

  describe('getApplicationNameTranslationString', () => {
    it('Should return the name of the application when defined with a string', () => {
      expect(
        getApplicationNameTranslationString(
          createApplicationTemplate(),
          createApplication({
            externalData: {
              identity: {
                data: {
                  name: 'Test User',
                },
                date: new Date(),
                status: 'success',
              },
            },
          }),
          (message) => message as any,
        ),
      ).toEqual('Test application')
    })

    it('Should return the correct application name based on a predefined age threshold', () => {
      expect(
        getApplicationNameTranslationString(
          createApplicationTemplate({
            name: (application) =>
              Number(application.answers.age) >= 20
                ? 'Adult Application'
                : 'Child Application',
          }),
          createApplication({
            answers: {
              age: 20,
            },
          }),
          (message) => message as any,
        ),
      ).toEqual('Adult Application')
    })

    it('Should return the name of the application when defined with a static string', () => {
      expect(
        getApplicationNameTranslationString(
          createApplicationTemplate({
            name: 'Normal Application',
          }),
          createApplication(),
          (message) => message as any,
        ),
      ).toEqual('Normal Application')
    })

    describe('getApplicationStatisticsNameTranslationString', () => {
      const applicationStatistics = {
        typeid: 'test',
        count: 1,
        draft: 1,
        inprogress: 1,
        completed: 1,
        rejected: 1,
        approved: 1,
      }
      it('Should return the translated name of the application statistics when defined with a string', () => {
        expect(
          getApplicationStatisticsNameTranslationString(
            createApplicationTemplate({
              name: 'test name',
            }),
            applicationStatistics,
            (message) => (message + ' formatted') as string,
          ),
        ).toEqual('test name formatted')
      })

      it('Should return the translated name of the application statistics when defined with a function', () => {
        expect(
          getApplicationStatisticsNameTranslationString(
            createApplicationTemplate({
              name: (application) => application.typeId + ' name',
            }),
            applicationStatistics,
            (message) => (message + ' formatted') as string,
          ),
        ).toEqual('test name formatted')
      })

      it('Should return the translated name of the application statistics when defined with a function that returns an object', () => {
        expect(
          getApplicationStatisticsNameTranslationString(
            createApplicationTemplate({
              name: (application) => ({
                name: application.typeId + ' name',
                value: '1',
              }),
            }),
            applicationStatistics,
            (message, value) => `${message} ${value?.value} formatted`,
          ),
        ).toEqual('test name 1 formatted')
      })
    })
  })

  describe('removeAttachmentFromAnswers', () => {
    it('Should remove an object from an array that contains the given key and leave the array empty', () => {
      const givenAnswers = {
        documents: [
          { id: 'doc1', attachmentId: 'some-key-123', name: 'Document 1' },
        ],
      }
      const expectedAnswers = {
        documents: [],
      }

      const result = removeObjectWithKeyFromAnswers(
        givenAnswers,
        'some-key-123',
      )

      expect(result).toEqual(expectedAnswers)
    })

    it('Should remove nested objects that contain the given key', () => {
      const givenAnswers = {
        section1: {
          attachment: { id: 'some-key-123', name: 'Remove me' },
          otherData: 'keep this',
        },
        section2: {
          data: 'keep this too',
        },
      }
      const expectedAnswers = {
        section1: {
          otherData: 'keep this',
        },
        section2: {
          data: 'keep this too',
        },
      }

      const result = removeObjectWithKeyFromAnswers(
        givenAnswers,
        'some-key-123',
      )

      expect(result).toEqual(expectedAnswers)
    })

    it('Should remove an object from an array that contains the given key', () => {
      const givenAnswers = {
        documents: [
          { id: 'doc1', attachmentId: 'some-key-123', name: 'Document 1' },
          { id: 'doc2', attachmentId: 'keep-this-key', name: 'Document 2' },
        ],
      }
      const expectedAnswers = {
        documents: [
          { id: 'doc2', attachmentId: 'keep-this-key', name: 'Document 2' },
        ],
      }

      const result = removeObjectWithKeyFromAnswers(
        givenAnswers,
        'some-key-123',
      )

      expect(result).toEqual(expectedAnswers)
    })

    it('Should remove nested objects that contain the given key', () => {
      const givenAnswers = {
        section1: {
          attachment: { id: 'some-key-123', name: 'Remove me' },
          otherData: 'keep this',
        },
        section2: {
          data: 'keep this too',
        },
      }
      const expectedAnswers = {
        section1: {
          otherData: 'keep this',
        },
        section2: {
          data: 'keep this too',
        },
      }

      const result = removeObjectWithKeyFromAnswers(
        givenAnswers,
        'some-key-123',
      )

      expect(result).toEqual(expectedAnswers)
    })

    it('Should handle deeply nested arrays and objects', () => {
      const givenAnswers = {
        deepSection: {
          documents: [
            {
              files: [
                { id: 'file1', attachmentId: 'some-key-123' },
                { id: 'file2', attachmentId: 'keep-this' },
              ],
            },
            {
              files: [{ id: 'file3', attachmentId: 'also-keep-this' }],
            },
          ],
        },
      }
      const expectedAnswers = {
        deepSection: {
          documents: [
            {
              files: [{ id: 'file2', attachmentId: 'keep-this' }],
            },
            {
              files: [{ id: 'file3', attachmentId: 'also-keep-this' }],
            },
          ],
        },
      }

      const result = removeObjectWithKeyFromAnswers(
        givenAnswers,
        'some-key-123',
      )

      expect(result).toEqual(expectedAnswers)
    })

    it('Should handle even more complex deeply nested arrays and objects', () => {
      const givenAnswers = {
        deepSection: {
          someRandomProp: { data: 'Some data' },
          deeperSection: {
            documents: [
              {
                files: [
                  { id: 'file1', attachmentId: 'some-key-123', nr: 77 },
                  { id: 'file2', attachmentId: 'keep-this', nr: 55 },
                ],
              },
              {
                files: [{ id: 'file3', attachmentId: 'also-keep-this' }],
              },
            ],
            otherSection: {
              nr: 100,
              name: 'Some Name',
              kids: [
                { kid: 'Some kid', phone: 1234567 },
                { kid: 'Some other kid', phone: 1234568 },
              ],
            },
          },
        },
      }

      const expectedAnswers = {
        deepSection: {
          someRandomProp: { data: 'Some data' },
          deeperSection: {
            documents: [
              {
                files: [{ id: 'file2', attachmentId: 'keep-this', nr: 55 }],
              },
              {
                files: [{ id: 'file3', attachmentId: 'also-keep-this' }],
              },
            ],
            otherSection: {
              nr: 100,
              name: 'Some Name',
              kids: [
                { kid: 'Some kid', phone: 1234567 },
                { kid: 'Some other kid', phone: 1234568 },
              ],
            },
          },
        },
      }

      const result = removeObjectWithKeyFromAnswers(
        givenAnswers,
        'some-key-123',
      )

      expect(result).toEqual(expectedAnswers)
    })

    it('Should return empty object when no answers provided', () => {
      const givenAnswers = {}
      const expectedAnswers = {}

      const result = removeObjectWithKeyFromAnswers(
        givenAnswers,
        'some-key-123',
      )

      expect(result).toEqual(expectedAnswers)
    })
  })

  describe('handleScheduledNotifications', () => {
    const createMockApplicationService = () =>
      (({
        cancelScheduledNotifications: jest.fn(),
        createScheduledNotifications: jest.fn(),
        reconcileDeadlineNotifications: jest.fn(
          (
            application: ApplicationWithAttachments,
            resolve: (current: ApplicationWithAttachments) => Promise<unknown>,
          ) => resolve(application),
        ),
      } as unknown) as ApplicationService)

    // Suffixes the formatted message with the requested locale so tests can
    // assert that `is` and `en` were actually resolved separately.
    const createMockIntlService = () =>
      (({
        useIntl: jest.fn((_namespaces: string[], locale: string) =>
          Promise.resolve({
            formatMessage: (descriptor: unknown) =>
              typeof descriptor === 'string'
                ? descriptor
                : `${
                    (descriptor as { defaultMessage: string }).defaultMessage
                  }-${locale}`,
          }),
        ),
      } as unknown) as IntlService)

    const createTemplateWithScheduledNotifications = (
      scheduledNotifications:
        | ScheduledNotificationConfig
        | ScheduledNotificationConfig[],
      name?: ReturnType<typeof createApplicationTemplate>['name'],
    ) => {
      const template = createApplicationTemplate(name ? { name } : undefined)
      const draftState = template.stateMachineConfig.states?.draft
      if (draftState?.meta) {
        draftState.meta = { ...draftState.meta, scheduledNotifications }
      }
      return template
    }

    const createDeadlineTemplate = () => {
      const template = createApplicationTemplate()
      const state = template.stateMachineConfig.states?.draft
      if (!state?.meta) throw new Error('Missing draft test state')
      state.meta.deadlineNotifications = {
        resolveDeadline: (application) =>
          typeof application.answers.deadline === 'string'
            ? new Date(application.answers.deadline)
            : undefined,
        daysBefore: [1],
        featureFlag: Features.applicationSystemHistory,
      }
      return template
    }

    const createServiceWithDueReminder = async (
      application: ApplicationWithAttachments,
      deadline: Date,
      status = NotificationStatus.PENDING,
    ) => {
      const reminder = {
        deadline_key: `${deadline.toISOString()}:1`,
        application_state: 'draft',
        schedule_time: new Date(deadline.getTime() - 86400000),
        schedule_status: status,
        update: jest.fn(),
      }
      reminder.update.mockImplementation(async (changes) => {
        Object.assign(reminder, changes)
        return reminder
      })
      const notificationModel = {
        findAll: jest.fn().mockResolvedValue([reminder]),
        create: jest.fn(),
        bulkCreate: jest.fn(),
        update: jest.fn().mockImplementation(async (changes, { where }) => {
          if (
            reminder.schedule_status === where.schedule_status &&
            (!('deadline_key' in where) ||
              reminder.deadline_key === where.deadline_key)
          ) {
            Object.assign(reminder, changes)
          }
        }),
      }
      const transaction = { LOCK: { UPDATE: 'UPDATE' } }
      const module = await Test.createTestingModule({
        providers: [
          ApplicationService,
          {
            provide: getModelToken(ApplicationModel),
            useValue: {
              findOne: jest.fn().mockResolvedValue({
                ...application,
                pruneAt: null,
                toJSON: () => application,
              }),
            },
          },
          {
            provide: getModelToken(ScheduledNotification),
            useValue: notificationModel,
          },
          {
            provide: Sequelize,
            useValue: {
              transaction: (
                callback: (tx: typeof transaction) => Promise<unknown>,
              ) => callback(transaction),
            },
          },
        ],
      }).compile()
      return {
        service: module.get(ApplicationService),
        reminder,
        notificationModel,
      }
    }

    it.each(['draft', 'review'])(
      'preserves a due reminder on entry to the eligible %s state',
      async (state) => {
        const deadline = new Date(Date.now() + 3600000)
        const application = createApplication({ state })
        const template = createDeadlineTemplate()
        const states = template.stateMachineConfig.states
        if (!states?.draft?.meta) throw new Error('Missing draft test state')
        states.draft.meta.deadlineNotifications = {
          resolveDeadline: () => deadline,
          daysBefore: [1],
        }
        states.review = { ...states.draft }
        const {
          service,
          reminder,
          notificationModel,
        } = await createServiceWithDueReminder(application, deadline)

        await handleScheduledNotifications(
          service,
          application,
          template,
          state,
          createMockIntlService(),
        )

        expect(reminder.schedule_status).toBe(NotificationStatus.PENDING)
        expect(reminder.application_state).toBe(state)
        expect(notificationModel.create).not.toHaveBeenCalled()
        expect(notificationModel.update).toHaveBeenCalledWith(
          { schedule_status: NotificationStatus.CANCELED },
          {
            where: {
              application_id: application.id,
              schedule_status: NotificationStatus.PENDING,
              deadline_key: null,
            },
          },
        )
      },
    )

    it.each(['unconfigured', 'missing deadline', 'disabled flag'])(
      'cancels a due reminder on entry to a state with %s',
      async (reason) => {
        const deadline = new Date(Date.now() + 3600000)
        const application = createApplication({ state: 'draft' })
        const template =
          reason === 'unconfigured'
            ? createApplicationTemplate()
            : createDeadlineTemplate()
        if (reason === 'disabled flag') {
          application.answers.deadline = deadline.toISOString()
        }
        const {
          service,
          reminder,
          notificationModel,
        } = await createServiceWithDueReminder(application, deadline)

        await handleScheduledNotifications(
          service,
          application,
          template,
          application.state,
          createMockIntlService(),
        )

        expect(reminder.schedule_status).toBe(NotificationStatus.CANCELED)
        expect(notificationModel.create).not.toHaveBeenCalled()
      },
    )

    it.each([
      NotificationStatus.CANCELED,
      NotificationStatus.SENT,
      NotificationStatus.FAILED,
    ])('does not requeue a due %s reminder on state entry', async (status) => {
      const deadline = new Date(Date.now() + 3600000)
      const application = createApplication({
        state: 'draft',
        answers: { deadline: deadline.toISOString() },
      })
      const template = createDeadlineTemplate()
      const draft = template.stateMachineConfig.states?.draft
      if (!draft?.meta?.deadlineNotifications) {
        throw new Error('Missing deadline test configuration')
      }
      delete draft.meta.deadlineNotifications.featureFlag
      const {
        service,
        reminder,
        notificationModel,
      } = await createServiceWithDueReminder(application, deadline, status)

      await handleScheduledNotifications(
        service,
        application,
        template,
        application.state,
        createMockIntlService(),
      )

      expect(reminder.schedule_status).toBe(status)
      expect(reminder.update).not.toHaveBeenCalled()
      expect(notificationModel.create).not.toHaveBeenCalled()
    })

    it('reconciles deadline reminders with translated names and links on saved answers', async () => {
      const applicationService = createMockApplicationService()
      const deadline = new Date(Date.now() + 3 * 24 * 3600 * 1000)
      const application = createApplication({
        state: 'draft',
        answers: { deadline: deadline.toISOString() },
      })
      const featureFlags = ({
        getValue: jest.fn().mockResolvedValue(true),
      } as unknown) as FeatureFlagService

      await handleDeadlineNotifications(
        applicationService,
        application,
        createDeadlineTemplate(),
        createMockIntlService(),
        featureFlags,
      )
      expect(
        applicationService.cancelScheduledNotifications,
      ).not.toHaveBeenCalled()
      expect(
        applicationService.createScheduledNotifications,
      ).not.toHaveBeenCalled()
      expect(
        applicationService.reconcileDeadlineNotifications,
      ).toHaveBeenCalledWith(application, expect.any(Function))
      expect(
        await jest.mocked(applicationService.reconcileDeadlineNotifications)
          .mock.results[0].value,
      ).toEqual([
        expect.objectContaining({
          deadline_key: `${deadline.toISOString()}:1`,
          args: expect.arrayContaining([
            expect.objectContaining({ key: 'applicationNameIs' }),
            expect.objectContaining({ key: 'applicationNameEn' }),
            expect.objectContaining({ key: 'applicationLink' }),
          ]),
        }),
      ])
    })

    it.each([undefined, false])(
      'reconciles an empty deadline schedule when the flag is %s',
      async (enabled) => {
        const applicationService = createMockApplicationService()
        await handleDeadlineNotifications(
          applicationService,
          createApplication({
            state: 'draft',
            answers: {
              deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
            },
          }),
          createDeadlineTemplate(),
          createMockIntlService(),
          enabled === undefined
            ? undefined
            : (({
                getValue: jest.fn().mockResolvedValue(enabled),
              } as unknown) as FeatureFlagService),
        )
        expect(
          applicationService.reconcileDeadlineNotifications,
        ).toHaveBeenCalledWith(expect.anything(), expect.any(Function))
        expect(
          await jest.mocked(applicationService.reconcileDeadlineNotifications)
            .mock.results[0].value,
        ).toEqual([])
      },
    )

    it('cancels deadline schedules when the resolver no longer returns a deadline', async () => {
      const applicationService = createMockApplicationService()
      const application = createApplication({ state: 'draft' })
      await handleDeadlineNotifications(
        applicationService,
        application,
        createDeadlineTemplate(),
        createMockIntlService(),
      )
      expect(
        applicationService.reconcileDeadlineNotifications,
      ).toHaveBeenCalledWith(application, expect.any(Function))
      expect(
        await jest.mocked(applicationService.reconcileDeadlineNotifications)
          .mock.results[0].value,
      ).toEqual([])
    })

    it('leaves non-opted-in templates and their existing schedules untouched', async () => {
      const applicationService = createMockApplicationService()
      await handleDeadlineNotifications(
        applicationService,
        createApplication({ state: 'draft' }),
        createApplicationTemplate(),
        createMockIntlService(),
      )
      expect(
        applicationService.reconcileDeadlineNotifications,
      ).not.toHaveBeenCalled()
      expect(
        applicationService.cancelScheduledNotifications,
      ).not.toHaveBeenCalled()
    })

    it('surfaces invalid deadline errors without replacing existing schedules', async () => {
      const applicationService = createMockApplicationService()
      await expect(
        handleDeadlineNotifications(
          applicationService,
          createApplication({
            state: 'draft',
            answers: { deadline: 'invalid' },
          }),
          createDeadlineTemplate(),
          createMockIntlService(),
        ),
      ).rejects.toThrow('invalid date')
      expect(
        applicationService.reconcileDeadlineNotifications,
      ).toHaveBeenCalledTimes(1)
    })

    it('does not prevent ordinary state notifications when deadline reconciliation fails', async () => {
      const applicationService = createMockApplicationService()
      const template = createTemplateWithScheduledNotifications({
        template: 'HNIPP.TEST',
        date: new Date(Date.now() + 86400000),
      })
      const state = template.stateMachineConfig.states?.draft
      if (!state?.meta) throw new Error('Missing draft test state')
      state.meta.deadlineNotifications = {
        resolveDeadline: () => new Date('invalid'),
        daysBefore: [1],
      }
      await expect(
        handleScheduledNotifications(
          applicationService,
          createApplication({ state: 'draft' }),
          template,
          'draft',
          createMockIntlService(),
        ),
      ).rejects.toThrow('invalid date')
      expect(
        applicationService.createScheduledNotifications,
      ).toHaveBeenCalledWith(expect.any(String), 'draft', [
        expect.objectContaining({ template: 'HNIPP.TEST' }),
      ])
    })

    it('surfaces translation failures rather than scheduling incomplete deadline messages', async () => {
      const applicationService = createMockApplicationService()
      const intlService = createMockIntlService()
      jest
        .mocked(intlService.useIntl)
        .mockRejectedValue(new Error('Contentful unavailable'))
      await expect(
        handleDeadlineNotifications(
          applicationService,
          createApplication({
            state: 'draft',
            answers: {
              deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
            },
          }),
          createDeadlineTemplate(),
          intlService,
          ({
            getValue: jest.fn().mockResolvedValue(true),
          } as unknown) as FeatureFlagService,
        ),
      ).rejects.toThrow('Contentful unavailable')
    })

    it('Should append the applicationLink arg when includeApplicationLink is set', async () => {
      const applicationService = createMockApplicationService()
      const intlService = createMockIntlService()
      const application = createApplication()
      const template = createTemplateWithScheduledNotifications({
        template: 'HNIPP.TEST',
        date: new Date('2026-08-08T23:59:00.000Z'),
        args: [{ key: 'expiryDate', value: '2026-08-10' }],
        includeApplicationLink: true,
      })

      await handleScheduledNotifications(
        applicationService,
        application,
        template,
        'draft',
        intlService,
      )

      expect(
        applicationService.createScheduledNotifications,
      ).toHaveBeenCalledWith(application.id, 'draft', [
        {
          template: 'HNIPP.TEST',
          schedule_time: new Date('2026-08-08T23:59:00.000Z'),
          args: [
            { key: 'expiryDate', value: '2026-08-10' },
            {
              key: 'applicationLink',
              value: expect.stringMatching(
                new RegExp(
                  `/umsoknir/example-common-actions/${application.id}$`,
                ),
              ),
            },
          ],
        },
      ])
    })

    it('Should leave args untouched when includeApplicationLink is not set', async () => {
      const applicationService = createMockApplicationService()
      const intlService = createMockIntlService()
      const application = createApplication()
      const template = createTemplateWithScheduledNotifications({
        template: 'HNIPP.TEST',
        date: new Date('2026-08-08T23:59:00.000Z'),
        args: [{ key: 'expiryDate', value: '2026-08-10' }],
      })

      await handleScheduledNotifications(
        applicationService,
        application,
        template,
        'draft',
        intlService,
      )

      expect(
        applicationService.createScheduledNotifications,
      ).toHaveBeenCalledWith(application.id, 'draft', [
        {
          template: 'HNIPP.TEST',
          schedule_time: new Date('2026-08-08T23:59:00.000Z'),
          args: [{ key: 'expiryDate', value: '2026-08-10' }],
        },
      ])
    })

    it('Should schedule a flag-gated config when the feature flag is enabled', async () => {
      const applicationService = createMockApplicationService()
      const intlService = createMockIntlService()
      const application = createApplication()
      const featureFlagService = ({
        getValue: jest.fn().mockResolvedValue(true),
      } as unknown) as FeatureFlagService
      const template = createTemplateWithScheduledNotifications({
        template: 'HNIPP.TEST',
        date: new Date('2026-08-08T23:59:00.000Z'),
        featureFlag: Features.applicationSystemHistory,
      })

      await handleScheduledNotifications(
        applicationService,
        application,
        template,
        'draft',
        intlService,
        featureFlagService,
      )

      expect(featureFlagService.getValue).toHaveBeenCalledWith(
        Features.applicationSystemHistory,
        false,
        undefined,
      )
      expect(
        applicationService.createScheduledNotifications,
      ).toHaveBeenCalledWith(application.id, 'draft', [
        {
          template: 'HNIPP.TEST',
          schedule_time: new Date('2026-08-08T23:59:00.000Z'),
          args: [],
        },
      ])
    })

    it('Should pass the current user through to the feature flag check, so percentage/targeted flags evaluate per-applicant rather than anonymously', async () => {
      const applicationService = createMockApplicationService()
      const intlService = createMockIntlService()
      const application = createApplication()
      const featureFlagService = ({
        getValue: jest.fn().mockResolvedValue(true),
      } as unknown) as FeatureFlagService
      const user = { nationalId: '1234567890' } as User
      const template = createTemplateWithScheduledNotifications({
        template: 'HNIPP.TEST',
        date: new Date('2026-08-08T23:59:00.000Z'),
        featureFlag: Features.applicationSystemHistory,
      })

      await handleScheduledNotifications(
        applicationService,
        application,
        template,
        'draft',
        intlService,
        featureFlagService,
        user,
      )

      expect(featureFlagService.getValue).toHaveBeenCalledWith(
        Features.applicationSystemHistory,
        false,
        user,
      )
    })

    it('Should skip a flag-gated config when the feature flag is disabled', async () => {
      const applicationService = createMockApplicationService()
      const intlService = createMockIntlService()
      const application = createApplication()
      const featureFlagService = ({
        getValue: jest.fn().mockResolvedValue(false),
      } as unknown) as FeatureFlagService
      const template = createTemplateWithScheduledNotifications({
        template: 'HNIPP.TEST',
        date: new Date('2026-08-08T23:59:00.000Z'),
        featureFlag: Features.applicationSystemHistory,
      })

      await handleScheduledNotifications(
        applicationService,
        application,
        template,
        'draft',
        intlService,
        featureFlagService,
      )

      expect(
        applicationService.createScheduledNotifications,
      ).not.toHaveBeenCalled()
    })

    it('Should skip a flag-gated config when no featureFlagService is provided', async () => {
      const applicationService = createMockApplicationService()
      const intlService = createMockIntlService()
      const application = createApplication()
      const template = createTemplateWithScheduledNotifications({
        template: 'HNIPP.TEST',
        date: new Date('2026-08-08T23:59:00.000Z'),
        featureFlag: Features.applicationSystemHistory,
      })

      await handleScheduledNotifications(
        applicationService,
        application,
        template,
        'draft',
        intlService,
      )

      expect(
        applicationService.createScheduledNotifications,
      ).not.toHaveBeenCalled()
    })

    it('Should append applicationNameIs/En args resolved from the template name when includeApplicationName is set', async () => {
      const applicationService = createMockApplicationService()
      const intlService = createMockIntlService()
      const application = createApplication()
      const template = createTemplateWithScheduledNotifications(
        {
          template: 'HNIPP.TEST',
          date: new Date('2026-08-08T23:59:00.000Z'),
          includeApplicationName: true,
        },
        { id: 'test.name', defaultMessage: 'Test Name' },
      )

      await handleScheduledNotifications(
        applicationService,
        application,
        template,
        'draft',
        intlService,
      )

      expect(intlService.useIntl).toHaveBeenCalledWith(expect.anything(), 'is')
      expect(intlService.useIntl).toHaveBeenCalledWith(expect.anything(), 'en')
      expect(
        applicationService.createScheduledNotifications,
      ).toHaveBeenCalledWith(application.id, 'draft', [
        {
          template: 'HNIPP.TEST',
          schedule_time: new Date('2026-08-08T23:59:00.000Z'),
          args: [
            { key: 'applicationNameIs', value: 'Test Name-is' },
            { key: 'applicationNameEn', value: 'Test Name-en' },
          ],
        },
      ])
    })

    it('Should expand a message-type arg into {key}Is/{key}En translated args', async () => {
      const applicationService = createMockApplicationService()
      const intlService = createMockIntlService()
      const application = createApplication()
      const template = createTemplateWithScheduledNotifications({
        template: 'HNIPP.TEST',
        date: new Date('2026-08-08T23:59:00.000Z'),
        args: [
          {
            key: 'reason',
            message: { id: 'test.reason', defaultMessage: 'Some reason' },
          },
        ],
      })

      await handleScheduledNotifications(
        applicationService,
        application,
        template,
        'draft',
        intlService,
      )

      expect(
        applicationService.createScheduledNotifications,
      ).toHaveBeenCalledWith(application.id, 'draft', [
        {
          template: 'HNIPP.TEST',
          schedule_time: new Date('2026-08-08T23:59:00.000Z'),
          args: [
            { key: 'reasonIs', value: 'Some reason-is' },
            { key: 'reasonEn', value: 'Some reason-en' },
          ],
        },
      ])
    })

    it('Should schedule a config without translation-dependent args when the CMS translation fetch fails, rather than rejecting', async () => {
      const applicationService = createMockApplicationService()
      const intlService = ({
        useIntl: jest.fn().mockRejectedValue(new Error('Contentful is down')),
      } as unknown) as IntlService
      const application = createApplication()
      const template = createTemplateWithScheduledNotifications({
        template: 'HNIPP.TEST',
        date: new Date('2026-08-08T23:59:00.000Z'),
        includeApplicationName: true,
        args: [
          { key: 'expiryDate', value: '2026-08-10' },
          {
            key: 'reason',
            message: { id: 'test.reason', defaultMessage: 'Some reason' },
          },
        ],
      })

      await expect(
        handleScheduledNotifications(
          applicationService,
          application,
          template,
          'draft',
          intlService,
        ),
      ).resolves.not.toThrow()

      expect(
        applicationService.createScheduledNotifications,
      ).toHaveBeenCalledWith(application.id, 'draft', [
        {
          template: 'HNIPP.TEST',
          schedule_time: new Date('2026-08-08T23:59:00.000Z'),
          // applicationNameIs/En and reasonIs/En are omitted, expiryDate survives
          args: [{ key: 'expiryDate', value: '2026-08-10' }],
        },
      ])
    })

    it('Should skip only the config whose feature flag check throws, still scheduling the others', async () => {
      const applicationService = createMockApplicationService()
      const intlService = createMockIntlService()
      const application = createApplication()
      const featureFlagService = ({
        getValue: jest
          .fn()
          .mockRejectedValueOnce(new Error('Flag service unavailable'))
          .mockResolvedValueOnce(true),
      } as unknown) as FeatureFlagService
      const template = createTemplateWithScheduledNotifications([
        {
          template: 'HNIPP.FAILING_FLAG',
          date: new Date('2026-08-08T23:59:00.000Z'),
          featureFlag: Features.applicationSystemHistory,
        },
        {
          template: 'HNIPP.WORKING_FLAG',
          date: new Date('2026-08-09T23:59:00.000Z'),
          featureFlag: Features.applicationSystemHistory,
        },
      ])

      await handleScheduledNotifications(
        applicationService,
        application,
        template,
        'draft',
        intlService,
        featureFlagService,
      )

      expect(
        applicationService.createScheduledNotifications,
      ).toHaveBeenCalledWith(application.id, 'draft', [
        {
          template: 'HNIPP.WORKING_FLAG',
          schedule_time: new Date('2026-08-09T23:59:00.000Z'),
          args: [],
        },
      ])
    })
  })
  describe('isHiddenFromApplicationSystemOverview', () => {
    const baseTemplate = createApplicationTemplate()
    const template = createApplicationTemplate({
      stateMachineConfig: {
        ...baseTemplate.stateMachineConfig,
        states: {
          ...baseTemplate.stateMachineConfig.states,
          approved: {
            meta: {
              name: 'Approved',
              status: 'approved',
              lifecycle: {
                ...DefaultStateLifeCycle,
                hideFromApplicationSystemOverview: true,
              },
            },
          },
        },
      },
    })

    it('Should return true when the current state hides the application from the overview', () => {
      expect(
        isHiddenFromApplicationSystemOverview(
          createApplication({ state: 'approved' }),
          template,
        ),
      ).toBe(true)
    })

    it('Should return false when the current state does not set the flag', () => {
      expect(
        isHiddenFromApplicationSystemOverview(
          createApplication({ state: 'draft' }),
          template,
        ),
      ).toBe(false)
    })

    it('Should return false when the state is unknown or the template is missing', () => {
      expect(
        isHiddenFromApplicationSystemOverview(
          createApplication({ state: 'doesNotExist' }),
          template,
        ),
      ).toBe(false)
      expect(
        isHiddenFromApplicationSystemOverview(
          createApplication({ state: 'approved' }),
          undefined,
        ),
      ).toBe(false)
    })
  })
})
