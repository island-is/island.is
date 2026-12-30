import { Test } from '@nestjs/testing'
import {
  createApplication,
  createApplicationTemplate,
} from '@island.is/application/testing'
import {
  ApplicationService,
  NotificationStatus,
} from '@island.is/application/api/core'
import { getApplicationTemplateByTypeId } from '@island.is/application/template-loader'
import { NotificationsApi } from '@island.is/clients/user-notification'
import { FileService } from '@island.is/application/api/files'
import { HistoryService } from '@island.is/application/api/history'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { ApplicationLifeCycleService } from '../application-lifecycle.service'
import { ApplicationChargeService } from '../../charge/application-charge.service'
import { FeatureFlagService, Features } from '@island.is/nest/feature-flags'

jest.mock('@island.is/application/template-loader', () => ({
  getApplicationTemplateByTypeId: jest.fn(),
}))

describe('deadline notification delivery', () => {
  const deadline = new Date('2026-06-08T23:59:59.999Z')
  const notification = {
    id: 'notification-id',
    application_id: 'app-id',
    application_state: 'draft',
    deadline_key: `${deadline.toISOString()}:1`,
    template: 'HNIPP.AS.PERIOD.ENDING.REMINDER',
    args: [],
  }
  let application = createApplication({ id: 'app-id', state: 'draft' })
  let inactive: { pruned?: boolean; userDeleted?: boolean; pruneAt?: Date }
  let state: NotificationStatus | undefined
  const logger = { info: jest.fn(), error: jest.fn(), child: jest.fn() }
  const notificationApi = {
    notificationsControllerCreateHnippNotification: jest.fn(),
  }
  const featureFlagService = { getValue: jest.fn() }
  let service: ApplicationLifeCycleService

  beforeEach(async () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-06-08T12:00:00.000Z'))
    jest.clearAllMocks()
    featureFlagService.getValue.mockResolvedValue(true)
    state = undefined
    inactive = {}
    application = createApplication({ id: 'app-id', state: 'draft' })
    logger.child.mockReturnValue(logger)
    notificationApi.notificationsControllerCreateHnippNotification.mockResolvedValue(
      {},
    )
    const template = createApplicationTemplate()
    const draft = template.stateMachineConfig.states?.draft
    if (!draft?.meta) throw new Error('Missing draft test state')
    draft.meta.deadlineNotifications = {
      resolveDeadline: () => deadline,
      daysBefore: [1],
    }
    jest.mocked(getApplicationTemplateByTypeId).mockResolvedValue(template)
    const record = {
      toJSON: () => application,
      get userDeleted() {
        return inactive.userDeleted ?? false
      },
      get pruned() {
        return inactive.pruned ?? false
      },
      get pruneAt() {
        return inactive.pruneAt
      },
    }
    const module = await Test.createTestingModule({
      providers: [
        ApplicationLifeCycleService,
        { provide: LOGGER_PROVIDER, useValue: logger },
        { provide: NotificationsApi, useValue: notificationApi },
        { provide: FeatureFlagService, useValue: featureFlagService },
        { provide: FileService, useValue: {} },
        { provide: HistoryService, useValue: {} },
        { provide: ApplicationChargeService, useValue: {} },
        {
          provide: ApplicationService,
          useValue: {
            findAllDueToBePruned: jest.fn().mockResolvedValue([]),
            findAllDueToBePostPruned: jest.fn().mockResolvedValue([]),
            findCurrentScheduledNotifications: jest
              .fn()
              .mockResolvedValue([notification]),
            markScheduledNotificationsSent: jest.fn(),
            processDeadlineNotification: async (
              _applicationId: string,
              _notificationId: string,
              process: (
                app: typeof record,
                current: typeof notification,
              ) => Promise<NotificationStatus>,
            ) => {
              state = await process(record, notification)
            },
          },
        },
      ],
    }).compile()
    service = module.get(ApplicationLifeCycleService)
  })
  afterEach(() => jest.useRealTimers())

  it('sends to the applicant and records success', async () => {
    await service.run()
    expect(
      notificationApi.notificationsControllerCreateHnippNotification,
    ).toHaveBeenCalledWith({
      createHnippNotificationDto: {
        recipient: application.applicant,
        templateId: notification.template,
        args: [],
      },
    })
    expect(state).toBe(NotificationStatus.SENT)
  })

  it('sends to distinct actors on behalf of the applicant', async () => {
    application.applicantActors = ['actor-1', 'actor-1', 'actor-2']
    await service.run()
    expect(
      notificationApi.notificationsControllerCreateHnippNotification,
    ).toHaveBeenCalledTimes(2)
    expect(
      notificationApi.notificationsControllerCreateHnippNotification,
    ).toHaveBeenCalledWith({
      createHnippNotificationDto: {
        recipient: 'actor-1',
        onBehalfOf: { nationalId: application.applicant },
        templateId: notification.template,
        args: [],
      },
    })
  })

  const configureFeatureFlag = async () => {
    const template = await getApplicationTemplateByTypeId(application.typeId)
    const draft = template.stateMachineConfig.states?.draft
    if (!draft?.meta?.deadlineNotifications) {
      throw new Error('Missing deadline test configuration')
    }
    draft.meta.deadlineNotifications.featureFlag =
      Features.secondarySchoolScheduledNotifications
  }

  it('rechecks the configured flag using the applicant before delivery', async () => {
    await configureFeatureFlag()
    application.applicantActors = ['actor-1']
    await service.run()
    expect(featureFlagService.getValue).toHaveBeenCalledWith(
      Features.secondarySchoolScheduledNotifications,
      false,
      expect.objectContaining({ nationalId: application.applicant }),
    )
    expect(state).toBe(NotificationStatus.SENT)
  })

  it('cancels an already queued reminder when its flag is disabled', async () => {
    await configureFeatureFlag()
    featureFlagService.getValue.mockResolvedValue(false)
    await service.run()
    expect(state).toBe(NotificationStatus.CANCELED)
    expect(
      notificationApi.notificationsControllerCreateHnippNotification,
    ).not.toHaveBeenCalled()
  })

  it('logs flag evaluation errors and fails without sending', async () => {
    await configureFeatureFlag()
    featureFlagService.getValue.mockRejectedValue(new Error('Flag unavailable'))
    await service.run()
    expect(state).toBe(NotificationStatus.FAILED)
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('Failed to send deadline notification'),
      expect.any(Error),
    )
    expect(
      notificationApi.notificationsControllerCreateHnippNotification,
    ).not.toHaveBeenCalled()
  })

  it('cancels when the application has been submitted', async () => {
    application.state = 'submitted'
    await service.run()
    expect(state).toBe(NotificationStatus.CANCELED)
    expect(
      notificationApi.notificationsControllerCreateHnippNotification,
    ).not.toHaveBeenCalled()
  })

  it.each([
    { pruned: true },
    { userDeleted: true },
    { pruneAt: new Date('2026-06-07T12:00:00.000Z') },
  ])('cancels inactive applications: %j', async (change) => {
    inactive = change
    await service.run()
    expect(state).toBe(NotificationStatus.CANCELED)
    expect(
      notificationApi.notificationsControllerCreateHnippNotification,
    ).not.toHaveBeenCalled()
  })

  it('cancels at the deadline instead of delivering late', async () => {
    jest.setSystemTime(deadline)
    await service.run()
    expect(state).toBe(NotificationStatus.CANCELED)
    expect(
      notificationApi.notificationsControllerCreateHnippNotification,
    ).not.toHaveBeenCalled()
  })

  it('cancels if the current deadline differs from the scheduled one', async () => {
    const template = createApplicationTemplate()
    const draft = template.stateMachineConfig.states?.draft
    if (!draft?.meta) throw new Error('Missing draft test state')
    draft.meta.deadlineNotifications = {
      resolveDeadline: () => new Date('2026-06-10T23:59:59.999Z'),
      daysBefore: [1],
    }
    jest.mocked(getApplicationTemplateByTypeId).mockResolvedValue(template)
    await service.run()
    expect(state).toBe(NotificationStatus.CANCELED)
    expect(
      notificationApi.notificationsControllerCreateHnippNotification,
    ).not.toHaveBeenCalled()
  })

  it('logs delivery errors and records failure', async () => {
    notificationApi.notificationsControllerCreateHnippNotification.mockRejectedValue(
      new Error('HNIPP unavailable'),
    )
    await service.run()
    expect(state).toBe(NotificationStatus.FAILED)
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('Failed to send deadline notification'),
      expect.any(Error),
    )
  })
})
