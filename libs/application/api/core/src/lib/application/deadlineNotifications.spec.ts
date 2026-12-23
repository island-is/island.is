import { Test } from '@nestjs/testing'
import { getModelToken } from '@nestjs/sequelize'
import { Sequelize } from 'sequelize-typescript'
import { ApplicationService } from './application.service'
import { Application } from './application.model'
import {
  ScheduledNotification,
  NotificationStatus,
} from '../scheduledNotification/scheduledNotifications.model'

describe('deadline notification reconciliation', () => {
  const now = new Date('2026-06-01T12:00:00.000Z')
  const snapshot = { id: 'app-id', state: 'draft', modified: now }
  const transaction = { LOCK: { UPDATE: 'UPDATE' } }
  const application = {
    ...snapshot,
    userDeleted: false,
    pruned: false,
    pruneAt: null,
    toJSON: jest.fn(),
  }
  const desired = {
    deadline_key: '2026-06-08T23:59:59.999Z:1',
    template: 'HNIPP.AS.PERIOD.ENDING.REMINDER',
    schedule_time: new Date('2026-06-07T23:59:59.999Z'),
    args: [],
  }
  const applicationModel = { findOne: jest.fn() }
  const notificationModel = {
    update: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
  }
  let service: ApplicationService

  beforeEach(async () => {
    jest.useFakeTimers()
    jest.setSystemTime(now)
    jest.clearAllMocks()
    applicationModel.findOne.mockResolvedValue(application)
    application.toJSON.mockReturnValue(application)
    notificationModel.findAll.mockResolvedValue([])
    const module = await Test.createTestingModule({
      providers: [
        ApplicationService,
        { provide: getModelToken(Application), useValue: applicationModel },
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
    service = module.get(ApplicationService)
  })
  afterEach(() => jest.useRealTimers())

  const existing = (
    status: NotificationStatus,
    key = desired.deadline_key,
  ) => ({
    deadline_key: key,
    schedule_status: status,
    update: jest.fn(),
  })

  it('cancels only legacy reminders when requested', async () => {
    await service.cancelScheduledNotifications(snapshot.id, {
      onlyLegacy: true,
    })
    expect(notificationModel.update).toHaveBeenCalledWith(
      { schedule_status: NotificationStatus.CANCELED },
      {
        where: {
          application_id: snapshot.id,
          schedule_status: NotificationStatus.PENDING,
          deadline_key: null,
        },
      },
    )
  })

  it('still cancels all pending reminders by default', async () => {
    await service.cancelScheduledNotifications(snapshot.id)
    expect(notificationModel.update).toHaveBeenCalledWith(
      { schedule_status: NotificationStatus.CANCELED },
      {
        where: {
          application_id: snapshot.id,
          schedule_status: NotificationStatus.PENDING,
        },
      },
    )
  })

  it('creates future reminders under an application row lock', async () => {
    await service.reconcileDeadlineNotifications(snapshot, async () => [
      desired,
    ])
    expect(applicationModel.findOne).toHaveBeenCalledWith({
      where: { id: snapshot.id },
      transaction,
      lock: 'UPDATE',
    })
    expect(notificationModel.create).toHaveBeenCalledWith(
      {
        ...desired,
        application_id: snapshot.id,
        application_state: snapshot.state,
      },
      { transaction },
    )
  })

  it('refreshes pending reminders without inserting duplicates', async () => {
    const pending = existing(NotificationStatus.PENDING)
    notificationModel.findAll.mockResolvedValue([pending])
    await service.reconcileDeadlineNotifications(snapshot, async () => [
      desired,
    ])
    expect(notificationModel.create).not.toHaveBeenCalled()
    expect(pending.update).toHaveBeenCalledWith(
      expect.objectContaining({
        schedule_status: NotificationStatus.PENDING,
        args: [],
      }),
      { transaction },
    )
  })

  it.each([NotificationStatus.SENT, NotificationStatus.FAILED])(
    'never requeues a %s reminder',
    async (status) => {
      const record = existing(status)
      notificationModel.findAll.mockResolvedValue([record])
      await service.reconcileDeadlineNotifications(snapshot, async () => [
        desired,
      ])
      expect(record.update).not.toHaveBeenCalled()
      expect(notificationModel.create).not.toHaveBeenCalled()
    },
  )

  it('cancels an old deadline and creates its replacement', async () => {
    const old = existing(NotificationStatus.PENDING, 'old-deadline')
    notificationModel.findAll.mockResolvedValue([old])
    await service.reconcileDeadlineNotifications(snapshot, async () => [
      desired,
    ])
    expect(old.update).toHaveBeenCalledWith(
      {
        schedule_status: NotificationStatus.CANCELED,
      },
      { transaction },
    )
    expect(notificationModel.create).toHaveBeenCalledTimes(1)
  })

  it('cancels pending reminders when the deadline disappears', async () => {
    const old = existing(NotificationStatus.PENDING)
    notificationModel.findAll.mockResolvedValue([old])
    await service.reconcileDeadlineNotifications(snapshot, async () => [])
    expect(old.update).toHaveBeenCalledWith(
      {
        schedule_status: NotificationStatus.CANCELED,
      },
      { transaction },
    )
  })

  it('restores canceled future reminders without losing their identity', async () => {
    const canceled = existing(NotificationStatus.CANCELED)
    notificationModel.findAll.mockResolvedValue([canceled])
    await service.reconcileDeadlineNotifications(snapshot, async () => [
      desired,
    ])
    expect(canceled.update).toHaveBeenCalled()
    expect(notificationModel.create).not.toHaveBeenCalled()
  })

  it('does not create or revive a reminder whose send time has passed', async () => {
    jest.setSystemTime(new Date('2026-06-08T12:00:00.000Z'))
    await service.reconcileDeadlineNotifications(snapshot, async () => [
      desired,
    ])
    expect(notificationModel.create).not.toHaveBeenCalled()
    const canceled = existing(NotificationStatus.CANCELED)
    notificationModel.findAll.mockResolvedValue([canceled])
    await service.reconcileDeadlineNotifications(snapshot, async () => [
      desired,
    ])
    expect(canceled.update).not.toHaveBeenCalled()
  })

  it('retains already pending due reminders until the deadline expires', async () => {
    jest.setSystemTime(new Date('2026-06-08T12:00:00.000Z'))
    const pending = existing(NotificationStatus.PENDING)
    notificationModel.findAll.mockResolvedValue([pending])
    await service.reconcileDeadlineNotifications(snapshot, async () => [
      desired,
    ])
    expect(pending.update).toHaveBeenCalledWith(
      expect.objectContaining({ schedule_status: NotificationStatus.PENDING }),
      { transaction },
    )
  })

  it.each([{ modified: new Date('2026-06-02') }, { state: 'submitted' }])(
    'resolves from the locked current application rather than a stale snapshot: %j',
    async (change) => {
      applicationModel.findOne.mockResolvedValue({ ...application, ...change })
      application.toJSON.mockReturnValue({ ...application, ...change })
      const resolve = jest.fn().mockResolvedValue([])
      expect(
        await service.reconcileDeadlineNotifications(snapshot, resolve),
      ).toBe(true)
      expect(resolve).toHaveBeenCalledWith(expect.objectContaining(change))
    },
  )

  it.each([{ pruned: true }, { userDeleted: true }, { pruneAt: now }])(
    'does not schedule inactive applications: %j',
    async (change) => {
      applicationModel.findOne.mockResolvedValue({ ...application, ...change })
      await service.reconcileDeadlineNotifications(snapshot, async () => [
        desired,
      ])
      expect(notificationModel.create).not.toHaveBeenCalled()
    },
  )

  it('does not process a reminder already handled by another worker', async () => {
    notificationModel.findOne.mockResolvedValue(
      existing(NotificationStatus.SENT),
    )
    const process = jest.fn()
    await service.processDeadlineNotification(
      snapshot.id,
      'notification-id',
      process,
    )
    expect(process).not.toHaveBeenCalled()
  })

  it('records delivery under locks for the current pending reminder', async () => {
    const pending = {
      ...existing(NotificationStatus.PENDING),
      schedule_time: new Date('2026-05-31T12:00:00.000Z'),
    }
    notificationModel.findOne.mockResolvedValue(pending)
    const process = jest.fn().mockResolvedValue(NotificationStatus.SENT)
    await service.processDeadlineNotification(
      snapshot.id,
      'notification-id',
      process,
    )
    expect(notificationModel.findOne).toHaveBeenCalledWith({
      where: { id: 'notification-id', application_id: snapshot.id },
      transaction,
      lock: 'UPDATE',
    })
    expect(process).toHaveBeenCalledWith(application, pending)
    expect(pending.update).toHaveBeenCalledWith(
      { schedule_status: NotificationStatus.SENT },
      { transaction },
    )
  })

  it('does not send a future reminder returned by an outdated worker fetch', async () => {
    notificationModel.findOne.mockResolvedValue({
      ...existing(NotificationStatus.PENDING),
      schedule_time: desired.schedule_time,
    })
    const process = jest.fn()
    await service.processDeadlineNotification(
      snapshot.id,
      'notification-id',
      process,
    )
    expect(process).not.toHaveBeenCalled()
  })
})
