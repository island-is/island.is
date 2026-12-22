import { Test, TestingModule } from '@nestjs/testing'
import { NotificationsService } from '../notifications.service'
import { LoggingModule, logger, LOGGER_PROVIDER } from '@island.is/logging'
import { HnippTemplate } from '../dto/hnippTemplate.response'
import { CreateHnippNotificationDto } from '../dto/createHnippNotification.dto'
import { CacheModule } from '@nestjs/cache-manager'
import { getModelToken } from '@nestjs/sequelize'
import { Notification } from '../notification.model'
import { ActorNotification } from '../actor-notification.model'
import { NotificationDelivery } from '../notification-delivery.model'
import { UserNotificationSender } from '../user-notification-sender.model'
import { ApiScope, DocumentsScope } from '@island.is/auth/scopes'
import { Op } from 'sequelize'
import type { User } from '@island.is/auth-nest-tools'

import {
  ExtendedPaginationDto,
  NotificationListFilter,
  UpdateNotificationDto,
  RenderedNotificationDto,
  PaginatedNotificationDto,
  PaginatedActorNotificationDto,
  UnreadNotificationsCountDto,
  UnseenNotificationsCountDto,
} from '../dto/notification.dto'
import { CmsService } from '@island.is/clients/cms'

const user: User = {
  nationalId: '1234567890',
  scope: [DocumentsScope.main],
  authorization: '',
  client: '',
}

const mockHnippTemplate: HnippTemplate = {
  templateId: 'HNIPP.DEMO.ID',
  title: 'Demo title ',
  externalBody: 'Demo body {{arg1}}',
  internalBody: 'Demo data copy',
  clickActionUrl: 'Demo click action {{arg2}}',
  args: ['arg1', 'arg2'],
  scope: '@island.is/documents',
  sourceType: 'General',
}

const mockTemplates = [mockHnippTemplate, mockHnippTemplate, mockHnippTemplate]

const mockCreateHnippNotificationDto: CreateHnippNotificationDto = {
  recipient: '1234567890',
  templateId: 'HNIPP.DEMO.ID',
  args: [
    { key: 'arg1', value: 'hello' },
    { key: 'arg2', value: 'world' },
  ],
}

describe('NotificationsService', () => {
  let service: NotificationsService
  let cmsService: CmsService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [CacheModule.register({}), LoggingModule],
      providers: [
        NotificationsService,
        {
          provide: LOGGER_PROVIDER,
          useValue: logger,
        },
        {
          provide: getModelToken(Notification),
          useClass: jest.fn(() => ({})),
        },
        {
          provide: getModelToken(ActorNotification),
          useClass: jest.fn(() => ({})),
        },
        {
          provide: getModelToken(NotificationDelivery),
          useClass: jest.fn(() => ({})),
        },
        {
          provide: getModelToken(UserNotificationSender),
          useClass: jest.fn(() => ({})),
        },
        {
          provide: CmsService,
          useValue: {
            fetchData: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get<NotificationsService>(NotificationsService)
    cmsService = module.get<CmsService>(CmsService)
  })

  it('should be defined', () => {
    expect(service).toBeDefined()
  })

  it('should get templates', async () => {
    jest
      .spyOn(service, 'getTemplates')
      .mockImplementation(() => Promise.resolve(mockTemplates))

    const templates = await service.getTemplates()
    expect(templates).toBeInstanceOf(Array)
    expect(templates).toEqual(mockTemplates)
  })

  it('should get template', async () => {
    jest
      .spyOn(service, 'getTemplate')
      .mockImplementation(() => Promise.resolve(mockHnippTemplate))
    const template = await service.getTemplate(mockHnippTemplate.templateId)
    expect(template).toBeInstanceOf(Object)
  })

  describe('template sourceType', () => {
    const mockCmsTemplates = (sourceTypes: (string | null)[]) =>
      jest.spyOn(cmsService, 'fetchData').mockResolvedValue({
        hnippTemplateCollection: {
          items: sourceTypes.map((sourceType) => ({
            ...mockHnippTemplate,
            sourceType,
          })),
        },
      } as never)

    it.each([
      { sourceType: 'Mail', expected: 'Mail' },
      { sourceType: 'Event', expected: 'Event' },
      { sourceType: 'General', expected: 'General' },
      { sourceType: null, expected: 'General' },
      { sourceType: 'Unknown', expected: 'General' },
    ])(
      'getTemplate returns $expected for a Contentful sourceType of $sourceType',
      async ({ sourceType, expected }) => {
        mockCmsTemplates([sourceType])

        const template = await service.getTemplate(mockHnippTemplate.templateId)

        expect(template.sourceType).toBe(expected)
      },
    )

    it('getTemplates defaults a missing sourceType to General', async () => {
      mockCmsTemplates(['Event', null])

      const templates = await service.getTemplates()

      expect(templates.map((template) => template.sourceType)).toEqual([
        'Event',
        'General',
      ])
    })
  })

  it('should validate when all required arguments are provided', () => {
    expect(() => {
      service.validate(mockHnippTemplate, mockCreateHnippNotificationDto.args)
    }).not.toThrow()
  })

  it('should throw error when required arguments are missing', () => {
    const incompleteArgs = [{ key: 'arg1', value: 'hello' }] // Missing arg2
    expect(() => {
      service.validate(mockHnippTemplate, incompleteArgs)
    }).toThrow('Missing required arguments')
  })

  it('should sanitize and return only valid arguments', () => {
    const warnSpy = jest
      .spyOn(logger, 'warn')
      .mockImplementation(() => undefined)
    const argsWithInvalid = [
      { key: 'arg1', value: 'hello' },
      { key: 'arg2', value: 'world' },
      { key: 'invalidArg', value: 'should be filtered' },
    ]
    const validArgs = service.sanitize(mockHnippTemplate, argsWithInvalid)
    expect(validArgs).toHaveLength(2)
    expect(validArgs).toEqual([
      { key: 'arg1', value: 'hello' },
      { key: 'arg2', value: 'world' },
    ])
    expect(warnSpy).toHaveBeenCalledWith(
      'Filtering out invalid notification argument',
      {
        templateId: mockHnippTemplate.templateId,
        invalidArgKey: 'invalidArg',
        validArgKeys: mockHnippTemplate.args,
      },
    )
    warnSpy.mockRestore()
  })

  it('should sanitize and return empty array when no valid arguments', () => {
    const invalidArgs = [
      { key: 'invalidArg1', value: 'should be filtered' },
      { key: 'invalidArg2', value: 'should be filtered' },
    ]
    const validArgs = service.sanitize(mockHnippTemplate, invalidArgs)
    expect(validArgs).toHaveLength(0)
  })

  it('should replace template {{placeholders}} with args', async () => {
    mockCreateHnippNotificationDto.args = [
      { key: 'arg1', value: 'hello' },
      { key: 'arg2', value: 'world' },
    ]
    const template = await service.formatArguments(
      mockCreateHnippNotificationDto.args,
      mockHnippTemplate,
    )
    expect(template.externalBody).toEqual('Demo body hello')
    expect(template.clickActionUrl).toEqual('Demo click action world')
  })

  describe('formatAndMapNotification', () => {
    const baseNotification = {
      id: 1,
      messageId: 'message-uuid',
      senderId: '5555555555',
      scope: '@island.is/documents',
      created: new Date(),
      updated: new Date(),
      read: false,
      seen: false,
      wasSent: true,
      priorityType: 'Actionable',
      sourceType: 'Mail',
      args: [
        { key: 'arg1', value: 'hello' },
        { key: 'arg2', value: 'world' },
      ],
    } as unknown as Notification

    const format = (
      notification: Notification,
      template: Partial<HnippTemplate> = {},
      locale: 'is' | 'en' = 'is',
    ) =>
      service.formatAndMapNotification(
        notification,
        mockHnippTemplate.templateId,
        locale,
        { ...mockHnippTemplate, ...template },
      )

    it('returns the stored priorityType and wasSent', async () => {
      const result = await format(
        {
          ...baseNotification,
          wasSent: false,
          priorityType: 'Informative',
        } as Notification,
        { priorityType: 'Actionable' },
      )
      expect(result.wasSent).toBe(false)
      expect(result.priorityType).toBe('Informative')
    })

    it('falls back to the template priorityType when none is stored', async () => {
      const result = await format(
        {
          ...baseNotification,
          priorityType: null,
        } as unknown as Notification,
        { priorityType: 'Informative' },
      )
      expect(result.priorityType).toBe('Informative')
    })

    it('returns the stored deadline, or null without one', async () => {
      const deadline = new Date('2026-12-01T16:00:00Z')
      const withDeadline = await format({
        ...baseNotification,
        deadline,
      } as Notification)
      expect(withDeadline.deadline).toEqual(deadline)

      const withoutDeadline = await format(baseNotification)
      expect(withoutDeadline.deadline).toBeNull()
    })

    it('returns the stored sourceType', async () => {
      const result = await format(baseNotification, { sourceType: 'Event' })
      expect(result.sourceType).toBe('Mail')
    })

    it('falls back to the template sourceType when none is stored', async () => {
      const result = await format(
        { ...baseNotification, sourceType: null } as unknown as Notification,
        { sourceType: 'Event' },
      )
      expect(result.sourceType).toBe('Event')
    })

    it('falls back to General when neither the notification nor the template has a sourceType', async () => {
      const result = await format(
        { ...baseNotification, sourceType: null } as unknown as Notification,
        { sourceType: undefined },
      )
      expect(result.sourceType).toBe('General')
    })

    it('returns the localized category label and the category key', async () => {
      const result = await format(
        baseNotification,
        { hnippCategory: 'Health', hnippCategoryIs: 'Heilbrigðismál' },
        'en',
      )
      expect(result.categoryLabel).toBe('Health')
      expect(result.category).toBe('heilbrigdismal')
    })

    it('uses the default category when the template has none', async () => {
      const is = await format(baseNotification)
      const en = await format(baseNotification, {}, 'en')
      expect(is.category).toBeNull()
      expect(is.categoryLabel).toBe('Almennt')
      expect(en.categoryLabel).toBe('General')
    })
  })

  describe('findMany', () => {
    it('should return a paginated list of notifications', async () => {
      const query = new ExtendedPaginationDto()
      const mockedResponse = new PaginatedNotificationDto()
      jest
        .spyOn(service, 'findMany')
        .mockImplementation(async () => mockedResponse)

      expect(await service.findMany(user.nationalId, query, [])).toBe(
        mockedResponse,
      )
    })
  })

  describe('findManyWithTemplate where clause', () => {
    let notificationModel: {
      findAll: jest.Mock
      count: jest.Mock
    }

    beforeEach(() => {
      notificationModel = service['notificationModel'] as unknown as {
        findAll: jest.Mock
        count: jest.Mock
      }
      notificationModel.findAll = jest.fn().mockResolvedValue([])
      notificationModel.count = jest.fn().mockResolvedValue(0)
      jest
        .spyOn(cmsService, 'fetchData')
        .mockResolvedValue({ hnippTemplateCollection: { items: [] } })
    })

    // paginate() calls count() with the plain where clause for totalCount
    const getWhere = () => notificationModel.count.mock.calls[0][0].where

    it('is unchanged when no filter is given', async () => {
      await service.findManyWithTemplate(user.nationalId, { locale: 'is' }, [
        DocumentsScope.main,
      ])

      expect(getWhere()).toStrictEqual({
        recipient: user.nationalId,
        scope: { [Op.in]: [DocumentsScope.main] },
      })
      expect(notificationModel.findAll.mock.calls[0][0].order).toEqual([
        ['id', 'DESC'],
      ])
    })

    it('adds read = false and priorityType = Actionable for ACTIONABLE_UNREAD', async () => {
      await service.findManyWithTemplate(
        user.nationalId,
        { locale: 'is', filter: NotificationListFilter.ACTIONABLE_UNREAD },
        [DocumentsScope.main],
      )

      expect(getWhere()).toStrictEqual({
        recipient: user.nationalId,
        scope: { [Op.in]: [DocumentsScope.main] },
        read: false,
        priorityType: 'Actionable',
      })
    })

    it('includes NULL priorityType rows for EXCLUDE_ACTIONABLE_UNREAD', async () => {
      await service.findManyWithTemplate(
        user.nationalId,
        {
          locale: 'is',
          filter: NotificationListFilter.EXCLUDE_ACTIONABLE_UNREAD,
        },
        [DocumentsScope.main],
      )

      expect(getWhere()).toStrictEqual({
        recipient: user.nationalId,
        scope: { [Op.in]: [DocumentsScope.main] },
        [Op.or]: [
          { read: true },
          { priorityType: { [Op.ne]: 'Actionable' } },
          { priorityType: null },
        ],
      })
    })

    it('keeps skipping the scope restriction for internal callers', async () => {
      await service.findManyWithTemplate(
        user.nationalId,
        { locale: 'is', filter: NotificationListFilter.ACTIONABLE_UNREAD },
        [ApiScope.internal],
      )

      expect(getWhere()).toStrictEqual({
        recipient: user.nationalId,
        read: false,
        priorityType: 'Actionable',
      })
    })
  })

  describe('findActorNotifications', () => {
    it('should return a paginated list of actor notifications', async () => {
      const recipient = '1234567890'
      const query = new ExtendedPaginationDto()
      const mockedResponse = new PaginatedActorNotificationDto()
      jest
        .spyOn(service, 'findActorNotifications')
        .mockImplementation(async () => mockedResponse)

      expect(await service.findActorNotifications(recipient, query)).toBe(
        mockedResponse,
      )
    })
  })

  describe('findOne', () => {
    it('should return a specific notification', async () => {
      const id = 123
      const mockedResponse = new RenderedNotificationDto()
      jest
        .spyOn(service, 'findOne')
        .mockImplementation(async () => mockedResponse)

      expect(await service.findOne(user, id, 'en')).toBe(mockedResponse)
    })
  })

  describe('update', () => {
    it('should update a notification', async () => {
      const id = 123
      const updateNotificationDto = new UpdateNotificationDto()
      const mockedResponse = new RenderedNotificationDto()
      jest
        .spyOn(service, 'update')
        .mockImplementation(async () => mockedResponse)

      expect(await service.update(user, id, updateNotificationDto, 'en')).toBe(
        mockedResponse,
      )
    })
  })

  describe('Seen', () => {
    it('should get all unseen notification count', async () => {
      const mockedResponse = new UnseenNotificationsCountDto()
      jest
        .spyOn(service, 'getUnseenNotificationsCount')
        .mockImplementation(async () => mockedResponse)

      expect(await service.getUnseenNotificationsCount(user)).toBe(
        mockedResponse,
      )
    })

    it('should mark all notifications as seen', async () => {
      jest
        .spyOn(service, 'markAllAsSeen')
        .mockImplementation(async () => undefined)

      expect(await service.markAllAsSeen(user)).toBe(undefined)
    })
  })

  describe('unread', () => {
    it('should get all unread notification count', async () => {
      const mockedResponse = new UnreadNotificationsCountDto()
      jest
        .spyOn(service, 'getUnreadNotificationsCount')
        .mockImplementation(async () => mockedResponse)

      expect(await service.getUnreadNotificationsCount(user)).toBe(
        mockedResponse,
      )
    })
  })

  describe('findDeliveries', () => {
    const deliveryRow = {
      id: 1,
      channel: 'email',
      sentTo: 'user@example.com',
      created: new Date('2026-04-15T10:00:00Z'),
    }

    it('returns only direct deliveries for a user notification', async () => {
      const findAll = jest.fn().mockResolvedValue([deliveryRow])
      // @ts-expect-error - replacing the injected model with a stub
      service.notificationDeliveryModel = { findAll }

      const result = await service.findDeliveries(42)

      expect(findAll).toHaveBeenCalledWith({
        where: { userNotificationId: 42, actorNotificationId: null },
        order: [['created', 'ASC']],
        attributes: ['id', 'channel', 'sentTo', 'created'],
      })
      expect(result).toEqual([deliveryRow])
    })

    it('filters by actorNotificationId when isActor is true', async () => {
      const findAll = jest.fn().mockResolvedValue([])
      // @ts-expect-error - replacing the injected model with a stub
      service.notificationDeliveryModel = { findAll }

      await service.findDeliveries(99, true)

      expect(findAll).toHaveBeenCalledWith({
        where: { actorNotificationId: 99 },
        order: [['created', 'ASC']],
        attributes: ['id', 'channel', 'sentTo', 'created'],
      })
    })
  })
})
