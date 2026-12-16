import { INestApplication, Type } from '@nestjs/common'
import { getConnectionToken, getModelToken } from '@nestjs/sequelize'
import { TestingModuleBuilder } from '@nestjs/testing'
import { Sequelize } from 'sequelize-typescript'
import { randomUUID } from 'crypto'

import {
  DelegationsApi,
  DelegationRecordDTO,
} from '@island.is/clients/auth/delegation-api'
import { CmsService } from '@island.is/clients/cms'
import { NationalRegistryV3ClientService } from '@island.is/clients/national-registry-v3'
import {
  CompanyExtendedInfo,
  CompanyRegistryClientService,
} from '@island.is/clients/rsk/company-registry'
import {
  ActorProfileDto,
  BlockedCategoryDto,
  BlockedSenderDto,
  UserProfileDto,
  UserProfileControllerFindUserProfileIncludeEnum as UserProfileInclude,
  UserProfileControllerGetActorProfileIncludeEnum as ActorProfileInclude,
  V2UsersApi,
} from '@island.is/clients/user-profile'
import { AuthDelegationType } from '@island.is/shared/types'
import { createNationalId } from '@island.is/testing/fixtures'
import { EmailService } from '@island.is/email-service'
import { SmsService } from '@island.is/nova-sms'
import { QueueService, getQueueServiceToken } from '@island.is/message-queue'
import { FeatureFlagService, Features } from '@island.is/nest/feature-flags'
import { testServer, truncate, useDatabase } from '@island.is/testing/nest'

import { UserNotificationsConfig } from '../../../../config'
import { FIREBASE_PROVIDER } from '../../../../constants'
import { AppModule } from '../../../app.module'
import { SequelizeConfigService } from '../../../sequelizeConfig.service'
import { Notification } from '../notification.model'
import { ActorNotification } from '../actor-notification.model'
import { UserNotificationSender } from '../user-notification-sender.model'
import {
  NotificationDelivery,
  NotificationChannel,
} from '../notification-delivery.model'
import { NotificationDispatchService } from '../notificationDispatch.service'
import { NotificationsService } from '../notifications.service'
import { InternalCreateHnippNotificationDto } from '../dto/createHnippNotification.dto'
import { wait } from './helpers'
import {
  MockDelegationsService,
  MockFeatureFlagService,
  MockNationalRegistryV3ClientService,
  MockUserNotificationsConfig,
  childOver16,
  childUnder16,
  companyUser,
  deceasedUser,
  delegateWhoDeclinesInformationalNotifications,
  delegationSubjectId,
  delegatorWithRestrictedDelegate,
  getMockHnippTemplate,
  inactiveCompanyStatus,
  inactiveCompanyUser,
  legalGuardianOne,
  legalGuardianTwo,
  mockTemplateId,
  restrictedDelegatorWithDelegate,
  userProfiles,
  userWhoDeclinesInformationalNotifications,
  userWithDelegations,
  userWithDelegations2,
  userWithDocumentNotificationsDisabled,
  userWithEmailNotificationsDisabled,
  userWithFeatureFlagDisabled,
  userWithNoDelegations,
  userWithNoEmail,
  userWithSendToDelegationsFeatureFlagDisabled,
} from './mocks'
import { NotificationsWorkerService } from './notificationsWorker.service'
import { EmailWorkerService, EmailQueueMessage } from './emailWorker.service'
import { SmsWorkerService, SmsQueueMessage } from './smsWorker.service'
import { PushWorkerService, PushQueueMessage } from './pushWorker.service'
import type {
  HnippTemplatePriorityType,
  HnippTemplateSourceType,
} from '../dto/hnippTemplate.response'

const workingHoursDelta = 1000 * 60 * 60 // 1 hour
const insideWorkingHours = new Date(2021, 1, 1, 9, 0, 0)
const outsideWorkingHours = new Date(2021, 1, 1, 7, 0, 0)

let mockBlockedCategories: BlockedCategoryDto[] = []
// Actor profiles are separate from user profiles, so the delegate's own
// onlyActionablePriorityNotifications never leaks into the actor profile
let mockActorOnlyActionable = false
let mockActorBlockedCategories: BlockedCategoryDto[] = []
let mockActorBlockedSenders: BlockedSenderDto[] = []
let mockBlockedSenders: BlockedSenderDto[] = []

// The actor profile preferences the tests toggle. Shared by the default actor
// profile mock and the overrides that outlive their tests, so none of them
// can silently drop a preference.
const getMockActorPreferences = (include?: string[]) => ({
  onlyActionablePriorityNotifications: mockActorOnlyActionable,
  ...(include?.includes(UserProfileInclude.NotificationSettings)
    ? {
        blockedCategories: mockActorBlockedCategories,
        blockedSenders: mockActorBlockedSenders,
      }
    : {}),
})

// The generated client sends an empty array as `include=`, which the
// user-profile service rejects with a 400, so the mock rejects it too.
const rejectEmptyInclude = (include?: unknown[]) =>
  include?.length === 0
    ? Promise.reject(new Error('Invalid include: '))
    : undefined

export const MockV2UsersApi = {
  userProfileControllerFindUserProfile: jest.fn(
    ({
      xParamNationalId,
      include,
    }: {
      xParamNationalId: string
      include?: UserProfileInclude[]
    }) => {
      const userProfile = userProfiles.find(
        (u) => u.nationalId === xParamNationalId,
      ) as UserProfileDto

      return (
        rejectEmptyInclude(include) ??
        Promise.resolve(
          include?.includes(UserProfileInclude.NotificationSettings)
            ? {
                ...userProfile,
                blockedCategories: mockBlockedCategories,
                blockedSenders: mockBlockedSenders,
              }
            : userProfile,
        )
      )
    },
  ),

  userProfileControllerGetActorProfile: jest.fn(
    ({
      xParamToNationalId,
      include,
    }: {
      xParamToNationalId: string
      include?: UserProfileInclude[]
    }) => {
      const profile = userProfiles.find(
        (u) => u.nationalId === xParamToNationalId,
      ) as UserProfileDto

      return (
        rejectEmptyInclude(include) ??
        Promise.resolve({
          ...profile,
          ...getMockActorPreferences(include),
        })
      )
    },
  ),
}
const mockContentfulGraphQLClientService = {
  fetchData: jest.fn(),
}
describe('NotificationsWorkerService', () => {
  let app: INestApplication
  let sequelize: Sequelize
  let notificationDispatch: NotificationDispatchService
  let emailService: EmailService
  let queue: QueueService
  let notificationModel: typeof Notification
  let actorNotificationModel: typeof ActorNotification
  let notificationsService: NotificationsService
  let notificationsWorkerService: NotificationsWorkerService
  let userProfileApi: V2UsersApi
  let nationalRegistryService: NationalRegistryV3ClientService
  let companyRegistryService: CompanyRegistryClientService
  let smsService: SmsService
  let notificationDeliveryModel: typeof NotificationDelivery
  let userNotificationSenderModel: typeof UserNotificationSender

  beforeAll(async () => {
    app = await testServer({
      appModule: AppModule,
      override: (builder: TestingModuleBuilder) =>
        builder
          .overrideProvider(NationalRegistryV3ClientService)
          .useClass(MockNationalRegistryV3ClientService)
          .overrideProvider(DelegationsApi)
          .useClass(MockDelegationsService)
          .overrideProvider(FeatureFlagService)
          .useClass(MockFeatureFlagService)
          .overrideProvider(V2UsersApi)
          .useValue(MockV2UsersApi)
          .overrideProvider(UserNotificationsConfig.KEY)
          .useValue(MockUserNotificationsConfig)
          .overrideProvider(FIREBASE_PROVIDER)
          .useValue({})
          .overrideProvider(CmsService)
          .useValue(mockContentfulGraphQLClientService),
      hooks: [
        useDatabase({ type: 'postgres', provider: SequelizeConfigService }),
      ],
    })

    sequelize = await app.resolve(getConnectionToken() as Type<Sequelize>)
    notificationDispatch = app.get(NotificationDispatchService)
    emailService = app.get(EmailService)
    queue = app.get(getQueueServiceToken('notifications'))
    notificationModel = app.get(getModelToken(Notification))
    actorNotificationModel = app.get(getModelToken(ActorNotification))
    notificationDeliveryModel = app.get(getModelToken(NotificationDelivery))
    userNotificationSenderModel = app.get(getModelToken(UserNotificationSender))
    notificationsService = app.get(NotificationsService)
    userProfileApi = app.get(V2UsersApi)
    nationalRegistryService = app.get(NationalRegistryV3ClientService)
    companyRegistryService = app.get(CompanyRegistryClientService)
    smsService = app.get(SmsService)

    notificationsWorkerService = await app.resolve(NotificationsWorkerService)
    const emailWorkerService = await app.resolve(EmailWorkerService)
    const smsWorkerService = await app.resolve(SmsWorkerService)
    const pushWorkerService = await app.resolve(PushWorkerService)

    notificationsWorkerService.run()
    emailWorkerService.run()
    smsWorkerService.run()
    pushWorkerService.run()
  })

  beforeEach(async () => {
    // ensure tests always work by setting time to 10 AM (working hour)
    jest.useFakeTimers({
      advanceTimers: true,
      now: insideWorkingHours,
    })

    jest.clearAllMocks()

    jest
      .spyOn(emailService, 'sendEmail')
      .mockReturnValue(Promise.resolve('message-id'))

    jest
      .spyOn(notificationDispatch, 'sendPushNotification')
      .mockReturnValue(Promise.resolve())

    jest.spyOn(smsService, 'sendSms').mockReturnValue(
      Promise.resolve({
        success: true,
        messagesTotal: 1,
        messages: [
          {
            uuid: 'mock-uuid',
            to: '1234567',
            status: 'queued' as const,
            error: false,
            segmentsTotal: 1,
            timestampRequest: new Date().toISOString(),
          },
        ],
      }),
    )

    jest
      .spyOn(notificationsService, 'getTemplate')
      .mockReturnValue(Promise.resolve(getMockHnippTemplate({})))

    jest.spyOn(nationalRegistryService, 'getName')

    jest.spyOn(companyRegistryService, 'getCompany').mockReturnValue(
      Promise.resolve<CompanyExtendedInfo>({
        nationalId: '1234567890',
        name: 'Test Company',
        formOfOperation: [],
        addresses: [],
        relatedParty: [],
        vat: [],
        status: 'somestatus',
      }),
    )
  })

  afterEach(async () => {
    await truncate(sequelize)
  })

  const addToQueue = async (recipient: string, urgent?: boolean) => {
    await queue.add({
      recipient,
      templateId: mockTemplateId,
      urgent,
      args: [{ key: 'organization', value: 'Test Crew' }],
    })

    // give the worker some time to process the message
    await wait(2)
  }

  it('should send email and push notification to recipient and to delegation holders', async () => {
    await addToQueue(userWithDelegations.nationalId)

    // should send email to primary recipient
    expect(emailService.sendEmail).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        to: expect.objectContaining({
          name: userWithDelegations.name,
          address: userWithDelegations.email,
        }),
        // email body should have a call-to-action button
        template: expect.objectContaining({
          body: expect.arrayContaining([
            expect.objectContaining({
              component: 'ImageWithLink',
              context: expect.objectContaining({
                href: 'https://island.is/minarsidur/postholf',
              }),
            }),
          ]),
        }),
      }),
    )

    // should send email to delegation recipient
    expect(emailService.sendEmail).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        to: expect.objectContaining({
          name: userWithDelegations.name, // should use the original recipient name
          address: userWithNoDelegations.email,
        }),
        // should not have 3rd party login - because subjectId is null for the delegation between userWithDelegations and userWitNoDelegations
        template: expect.objectContaining({
          body: expect.arrayContaining([
            expect.objectContaining({
              component: 'ImageWithLink',
              context: expect.objectContaining({
                href: 'https://island.is/minarsidur/postholf',
              }),
            }),
          ]),
        }),
      }),
    )

    expect(emailService.sendEmail).toHaveBeenCalledTimes(2)

    // should write only the primary recipient message to db (delegation notifications are not saved)
    const messages = await notificationModel.findAll()
    const recipientMessage = messages.find(
      (message) => message.recipient === userWithDelegations.nationalId,
    )
    expect(messages).toHaveLength(1)
    expect(recipientMessage).toBeDefined()

    // should only send push notification for primary recipient
    expect(notificationDispatch.sendPushNotification).toHaveBeenCalledTimes(1)
    expect(notificationDispatch.sendPushNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        nationalId: userWithDelegations.nationalId,
        userNotificationId: recipientMessage?.id,
      }),
    )

    // should have gotten user profile for primary recipient
    expect(
      userProfileApi.userProfileControllerFindUserProfile,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        xParamNationalId: userWithDelegations.nationalId,
      }),
    )

    // should have gotten actor profile for delegation holder
    expect(
      userProfileApi.userProfileControllerGetActorProfile,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        xParamToNationalId: userWithNoDelegations.nationalId,
      }),
    )
  })

  it('should not send email or push notifications to delegation holders if recipient is a delegation holder (test correct propagation of emails to delegation holders)', async () => {
    // userWithDelegations2 -> userWithDelegations -X userWitNoDelegations
    await addToQueue(userWithDelegations2.nationalId)

    // Should not have been called 3 times if propagation is correct
    expect(emailService.sendEmail).toHaveBeenCalledTimes(2)

    // should send email to primary recipient
    expect(emailService.sendEmail).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        to: expect.objectContaining({
          name: userWithDelegations2.name,
          address: userWithDelegations2.email,
        }),
        template: expect.objectContaining({
          body: expect.arrayContaining([
            expect.objectContaining({
              component: 'ImageWithLink',
              context: expect.objectContaining({
                href: 'https://island.is/minarsidur/postholf',
              }),
            }),
          ]),
        }),
      }),
    )

    // should send email to delegation recipient
    expect(emailService.sendEmail).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        to: expect.objectContaining({
          name: userWithDelegations2.name, // should use the original recipient name
          address: userWithDelegations.email,
        }),
        // should use 3rd party login - because subjectId is not null for the delegation between userWithDelegations2 and userWithDelegations
        template: expect.objectContaining({
          body: expect.arrayContaining([
            expect.objectContaining({
              component: 'ImageWithLink',
              context: expect.objectContaining({
                href: `https://island.is/bff/login?login_hint=${delegationSubjectId}&target_link_uri=https://island.is/minarsidur/postholf`,
              }),
            }),
          ]),
        }),
      }),
    )
  })

  it('should use clickActionUrl that is provided if the url is not a service portal url', async () => {
    const notServicePortalUrl = 'https://island.is/something-else/'
    jest
      .spyOn(notificationsService, 'getTemplate')
      .mockReturnValue(
        Promise.resolve(
          getMockHnippTemplate({ clickActionUrl: notServicePortalUrl }),
        ),
      )

    await addToQueue(userWithDelegations2.nationalId)

    // should send email to primary recipient
    expect(emailService.sendEmail).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        to: expect.objectContaining({
          name: userWithDelegations2.name,
          address: userWithDelegations2.email,
        }),
        // should not use 3rd party login because the clickActionUrl is not a service portal url
        template: expect.objectContaining({
          body: expect.arrayContaining([
            expect.objectContaining({
              component: 'ImageWithLink',
              context: expect.objectContaining({
                href: notServicePortalUrl,
              }),
            }),
          ]),
        }),
      }),
    )

    // should send email to delegation recipient
    expect(emailService.sendEmail).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        to: expect.objectContaining({
          name: userWithDelegations2.name, // should use the original recipient name
          address: userWithDelegations.email,
        }),
        // should not use 3rd party login because the clickActionUrl is not a service portal url
        template: expect.objectContaining({
          body: expect.arrayContaining([
            expect.objectContaining({
              component: 'ImageWithLink',
              context: expect.objectContaining({
                href: notServicePortalUrl,
              }),
            }),
          ]),
        }),
      }),
    )
  })

  it('should not send email or push notification if we are outside working hours (8 AM - 11 PM) ', async () => {
    jest.setSystemTime(outsideWorkingHours)

    // First message will be handled since the receiveMessages call is waiting (wait time is max 20s and returns when a message is ready)
    // This ensures that the next message is added after time is set outside working hours
    await addToQueue(userWithNoDelegations.nationalId)
    await addToQueue(userWithNoDelegations.nationalId)

    expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
    expect(notificationDispatch.sendPushNotification).toHaveBeenCalledTimes(1)

    // reset time to inside working hour
    jest.advanceTimersByTime(workingHoursDelta)
    // give worker some time to process message
    await wait(2)

    expect(emailService.sendEmail).toHaveBeenCalledTimes(2)
    expect(notificationDispatch.sendPushNotification).toHaveBeenCalledTimes(2)
  }, 10_000)

  it('should not send email or push notification if no profile is found for recipient', async () => {
    await addToQueue('1234567890')

    expect(emailService.sendEmail).not.toHaveBeenCalled()
    expect(notificationDispatch.sendPushNotification).not.toHaveBeenCalled()
  })

  it('should not send notification if company is inactive', async () => {
    jest.spyOn(companyRegistryService, 'getCompany').mockReturnValue(
      Promise.resolve<CompanyExtendedInfo>({
        nationalId: inactiveCompanyUser.nationalId,
        name: 'Inactive Company',
        formOfOperation: [],
        addresses: [],
        relatedParty: [],
        vat: [],
        status: inactiveCompanyStatus,
      }),
    )

    await addToQueue(inactiveCompanyUser.nationalId)

    expect(emailService.sendEmail).not.toHaveBeenCalled()
    expect(notificationDispatch.sendPushNotification).not.toHaveBeenCalled()
  })

  it('should not send email or push notification if recipient is deceased', async () => {
    await addToQueue(deceasedUser.nationalId)

    expect(emailService.sendEmail).not.toHaveBeenCalled()
    expect(notificationDispatch.sendPushNotification).not.toHaveBeenCalled()
  })

  it('should not send email if feature flag is turned off', async () => {
    await addToQueue(userWithFeatureFlagDisabled.nationalId)

    expect(emailService.sendEmail).not.toHaveBeenCalled()
    expect(notificationDispatch.sendPushNotification).toHaveBeenCalledTimes(1)
  })

  it('should not send email to delegations if feature flag is turned off', async () => {
    await addToQueue(userWithSendToDelegationsFeatureFlagDisabled.nationalId)

    expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
    expect(notificationDispatch.sendPushNotification).toHaveBeenCalledTimes(1)
  })

  it('should not send email if user has no email registered', async () => {
    await addToQueue(userWithNoEmail.nationalId)

    expect(emailService.sendEmail).not.toHaveBeenCalled()
    expect(notificationDispatch.sendPushNotification).toHaveBeenCalledTimes(1)
  })

  it('should not send email if user has email notifications disabled', async () => {
    await addToQueue(userWithEmailNotificationsDisabled.nationalId)

    expect(emailService.sendEmail).not.toHaveBeenCalled()
    expect(notificationDispatch.sendPushNotification).toHaveBeenCalledTimes(1)
  })

  it('should not send push notifications if user has document notifications disabled', async () => {
    await addToQueue(userWithDocumentNotificationsDisabled.nationalId)

    expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
    expect(notificationDispatch.sendPushNotification).not.toHaveBeenCalled()
  })

  it('should call national registry for persons', async () => {
    await addToQueue(userWithNoDelegations.nationalId)

    expect(nationalRegistryService.getName).toHaveBeenCalled()
    expect(nationalRegistryService.getName).toHaveBeenCalledWith(
      userWithNoDelegations.nationalId,
    )
    expect(companyRegistryService.getCompany).not.toHaveBeenCalled()
    expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
    expect(notificationDispatch.sendPushNotification).toHaveBeenCalledTimes(1)
  })

  it('should call company registry for companies', async () => {
    await addToQueue(companyUser.nationalId)

    expect(nationalRegistryService.getName).not.toHaveBeenCalled()
    expect(companyRegistryService.getCompany).toHaveBeenCalled()
    expect(companyRegistryService.getCompany).toHaveBeenCalledWith(
      companyUser.nationalId,
    )
    expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
    expect(notificationDispatch.sendPushNotification).not.toHaveBeenCalled()
  })

  describe('Actor Notifications', () => {
    it('should keep the deadline when onBehalfOf is provided without rootMessageId', async () => {
      const deadline = '2026-12-01T16:00:00.000Z'
      const queueAddSpy = jest.spyOn(queue, 'add')

      await queue.add({
        recipient: userWithNoDelegations.nationalId,
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
        onBehalfOf: {
          nationalId: userWithDelegations.nationalId,
          name: userWithDelegations.name,
        },
        deadline,
      })
      await wait(3)

      const userNotifications = await notificationModel.findAll({
        where: { recipient: userWithDelegations.nationalId },
      })
      expect(userNotifications).toHaveLength(1)
      expect(userNotifications[0].deadline?.toISOString()).toBe(deadline)

      const actorMessages = queueAddSpy.mock.calls
        .map(([message]) => message as InternalCreateHnippNotificationDto)
        .filter(
          (message) => message.rootMessageId === userNotifications[0].messageId,
        )
      expect(actorMessages).toHaveLength(1)
      expect(actorMessages[0].deadline).toBe(deadline)
    })

    it('should target a specific actor when onBehalfOf is provided without rootMessageId', async () => {
      // Clear mocks to isolate this test
      jest.clearAllMocks()

      // Spy on queue.add to verify actor notifications are added to queue
      const queueAddSpy = jest.spyOn(queue, 'add')

      // Add a message with onBehalfOf but no rootMessageId
      // This targets a specific actor (message.recipient becomes actorNationalId)
      await queue.add({
        recipient: userWithNoDelegations.nationalId, // This becomes the actorNationalId
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
        onBehalfOf: {
          nationalId: userWithDelegations.nationalId, // Original recipient
          name: userWithDelegations.name,
        },
        // No rootMessageId - this triggers the specific actor targeting flow
      })

      // Wait for processing
      await wait(3)

      // Verify user notification was created for the original recipient (onBehalfOf.nationalId)
      const userNotifications = await notificationModel.findAll({
        where: { recipient: userWithDelegations.nationalId },
      })
      expect(userNotifications).toHaveLength(1)
      const userNotification = userNotifications[0]

      // Verify user notification has correct structure
      expect(userNotification.messageId).toBeDefined()
      expect(userNotification.recipient).toBe(userWithDelegations.nationalId)
      expect(userNotification.templateId).toBe(mockTemplateId)

      // Verify actor notifications were added to queue, but ONLY for the specific actor
      expect(queueAddSpy).toHaveBeenCalled()

      // Get all calls to queue.add
      const queueAddCalls = queueAddSpy.mock.calls

      // Filter calls that are actor notifications (have onBehalfOf and rootMessageId)
      const actorNotificationQueueCalls = queueAddCalls.filter((call) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const message = call[0] as any
        return (
          message.onBehalfOf &&
          message.rootMessageId &&
          message.rootMessageId === userNotification.messageId
        )
      })

      // Should have added actor notification to queue ONLY for the targeted actor
      expect(actorNotificationQueueCalls.length).toBe(1)

      // Verify the actor notification in queue is for the specific actor we targeted
      const actorNotificationMessage =
        actorNotificationQueueCalls[0][0] as InternalCreateHnippNotificationDto
      expect(actorNotificationMessage.recipient).toBe(
        userWithNoDelegations.nationalId,
      ) // Should be the targeted actor
      expect(actorNotificationMessage.rootMessageId).toBe(
        userNotification.messageId,
      )
      expect(actorNotificationMessage.onBehalfOf?.nationalId).toBe(
        userWithDelegations.nationalId,
      )

      // Verify that if there were multiple delegations, only the targeted one was queued
      // (userWithDelegations might have multiple delegations, but we only target one)
      const allActorNotifications = actorNotificationQueueCalls.filter(
        (call) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const message = call[0] as any
          return (
            message.onBehalfOf?.nationalId === userWithDelegations.nationalId
          )
        },
      )
      expect(allActorNotifications.length).toBe(1) // Only one actor notification

      queueAddSpy.mockRestore()
    })

    it('should create user notification DB record and add actor notifications to queue when messaging a user with delegations', async () => {
      // Clear mocks to isolate this test
      jest.clearAllMocks()

      // Spy on queue.add to verify actor notifications are added to queue
      const queueAddSpy = jest.spyOn(queue, 'add')

      // Add a message for a user with delegations
      await addToQueue(userWithDelegations.nationalId)

      // Wait for processing
      await wait(3)

      // Verify user notification was created in DB
      const userNotifications = await notificationModel.findAll({
        where: { recipient: userWithDelegations.nationalId },
      })
      expect(userNotifications).toHaveLength(1)
      const userNotification = userNotifications[0]

      // Verify user notification has correct structure
      expect(userNotification.messageId).toBeDefined()
      expect(userNotification.recipient).toBe(userWithDelegations.nationalId)
      expect(userNotification.templateId).toBe(mockTemplateId)

      // Verify actor notifications were added to the queue
      // The queue.add should have been called for each delegation
      expect(queueAddSpy).toHaveBeenCalled()

      // Get all calls to queue.add
      const queueAddCalls = queueAddSpy.mock.calls

      // Filter calls that are actor notifications (have onBehalfOf and rootMessageId)
      const actorNotificationQueueCalls = queueAddCalls.filter((call) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const message = call[0] as any
        return (
          message.onBehalfOf &&
          message.rootMessageId &&
          message.rootMessageId === userNotification.messageId
        )
      })

      // Should have added actor notifications to queue for each delegation
      expect(actorNotificationQueueCalls.length).toBeGreaterThan(0)

      // Verify each actor notification in queue has correct structure
      actorNotificationQueueCalls.forEach((call) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const message = call[0] as any
        expect(message.rootMessageId).toBe(userNotification.messageId)
        expect(message.onBehalfOf).toBeDefined()
        expect(message.onBehalfOf?.nationalId).toBe(
          userWithDelegations.nationalId,
        )
        expect(message.recipient).toBeDefined() // Should be the delegation holder
        expect(message.templateId).toBe(mockTemplateId)
        expect(message.args).toBeDefined()
      })

      // Note: Since the worker is running continuously, the queued actor notifications
      // may be processed immediately. The important thing is that they were added
      // to the queue with the correct structure (onBehalfOf and rootMessageId).
      // The actual processing and DB creation is tested in the other test.
    })

    it('should not send delegation notifications when template scope is not in allowed notification scopes', async () => {
      // Clear mocks to isolate this test
      jest.clearAllMocks()

      // Spy on queue.add to verify actor notifications are NOT added to queue
      const queueAddSpy = jest.spyOn(queue, 'add')

      // Mock template with a scope that is NOT in notificationScopes
      // Using a scope that doesn't support delegation notifications
      const invalidScope = '@island.is/invalid-scope'
      jest
        .spyOn(notificationsService, 'getTemplate')
        .mockReturnValue(
          Promise.resolve(getMockHnippTemplate({ scope: invalidScope })),
        )

      // Add a message for a user with delegations
      await addToQueue(userWithDelegations.nationalId)

      // Wait for processing
      await wait(3)

      // Verify user notification was still created
      const userNotifications = await notificationModel.findAll({
        where: { recipient: userWithDelegations.nationalId },
      })
      expect(userNotifications).toHaveLength(1)

      // Verify user notification has the invalid scope stored
      const userNotification = userNotifications[0]
      expect(userNotification.scope).toBe(invalidScope)

      // Verify NO actor notifications were added to queue
      // (because the scope is not in notificationScopes)
      const queueAddCalls = queueAddSpy.mock.calls
      const actorNotificationQueueCalls = queueAddCalls.filter((call) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const message = call[0] as any
        return message.onBehalfOf && message.rootMessageId
      })
      expect(actorNotificationQueueCalls).toHaveLength(0)

      // Verify email was still sent to primary recipient
      expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
      expect(emailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: expect.objectContaining({
            address: userWithDelegations.email,
          }),
        }),
      )

      queueAddSpy.mockRestore()
    })

    it('should send delegation notifications when template scope is in allowed notification scopes', async () => {
      // Clear mocks to isolate this test
      jest.clearAllMocks()

      // Spy on queue.add to verify actor notifications are added to queue
      const queueAddSpy = jest.spyOn(queue, 'add')

      // Mock template with a valid scope (DocumentsScope.main which is in notificationScopes)
      const validScope = '@island.is/documents'
      jest
        .spyOn(notificationsService, 'getTemplate')
        .mockReturnValue(
          Promise.resolve(getMockHnippTemplate({ scope: validScope })),
        )

      // Add a message for a user with delegations
      await addToQueue(userWithDelegations.nationalId)

      // Wait for processing
      await wait(3)

      // Verify user notification was created with the valid scope
      const userNotifications = await notificationModel.findAll({
        where: { recipient: userWithDelegations.nationalId },
      })
      expect(userNotifications).toHaveLength(1)
      const userNotification = userNotifications[0]
      expect(userNotification.scope).toBe(validScope)

      // Verify actor notifications WERE added to queue
      // (because the scope is in notificationScopes)
      const queueAddCalls = queueAddSpy.mock.calls
      const actorNotificationQueueCalls = queueAddCalls.filter((call) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const message = call[0] as any
        return (
          message.onBehalfOf &&
          message.rootMessageId &&
          message.rootMessageId === userNotification.messageId
        )
      })
      expect(actorNotificationQueueCalls.length).toBeGreaterThan(0)

      queueAddSpy.mockRestore()
    })

    it('should use default scope (DocumentsScope.main) when template scope is not provided', async () => {
      // Clear mocks to isolate this test
      jest.clearAllMocks()

      // Spy on queue.add to verify actor notifications are added to queue
      const queueAddSpy = jest.spyOn(queue, 'add')

      // Mock template with no scope (should default to DocumentsScope.main)
      jest
        .spyOn(notificationsService, 'getTemplate')
        .mockReturnValue(
          Promise.resolve(getMockHnippTemplate({ scope: undefined })),
        )

      // Add a message for a user with delegations
      await addToQueue(userWithDelegations.nationalId)

      // Wait for processing
      await wait(3)

      // Verify user notification was created with the default scope
      const userNotifications = await notificationModel.findAll({
        where: { recipient: userWithDelegations.nationalId },
      })
      expect(userNotifications).toHaveLength(1)
      const userNotification = userNotifications[0]
      // Should default to DocumentsScope.main which is '@island.is/documents'
      expect(userNotification.scope).toBe('@island.is/documents')

      // Verify actor notifications WERE added to queue
      // (because the default scope is in notificationScopes)
      const queueAddCalls = queueAddSpy.mock.calls
      const actorNotificationQueueCalls = queueAddCalls.filter((call) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const message = call[0] as any
        return (
          message.onBehalfOf &&
          message.rootMessageId &&
          message.rootMessageId === userNotification.messageId
        )
      })
      expect(actorNotificationQueueCalls.length).toBeGreaterThan(0)

      queueAddSpy.mockRestore()
    })

    it('should only send actor notifications to delegations that have the specified scope', async () => {
      // Clear mocks to isolate this test
      jest.clearAllMocks()

      // Create a test user with multiple delegations for different scopes
      const testUserNationalId = createNationalId('person')
      const actorWithDocumentsScope = createNationalId('person')
      const actorWithOtherScope = createNationalId('person')

      // Helper function to create paginated delegation response
      const createDelegationResponse = (
        delegations: DelegationRecordDTO[],
      ) => ({
        data: delegations,
        totalCount: delegations.length,
        pageInfo: {
          hasNextPage: false,
          hasPreviousPage: false,
          startCursor: '',
          endCursor: '',
        },
      })

      // Mock the delegations API to return scope-filtered delegations
      const delegationsApi = app.get(DelegationsApi)
      const getDelegationRecordsSpy = jest
        .spyOn(delegationsApi, 'delegationsControllerGetDelegationRecords')
        .mockImplementation(async ({ xQueryNationalId, scopes }) => {
          // For test user, return scope-filtered delegations
          if (xQueryNationalId === testUserNationalId) {
            const scope = Array.isArray(scopes) ? scopes[0] : scopes
            if (scope === '@island.is/documents') {
              return createDelegationResponse([
                {
                  fromNationalId: testUserNationalId,
                  toNationalId: actorWithDocumentsScope,
                  subjectId: null,
                  type: AuthDelegationType.ProcurationHolder,
                  customDelegationScopes: null,
                },
              ])
            } else if (scope === '@island.is/other-scope') {
              return createDelegationResponse([
                {
                  fromNationalId: testUserNationalId,
                  toNationalId: actorWithOtherScope,
                  subjectId: null,
                  type: AuthDelegationType.ProcurationHolder,
                  customDelegationScopes: null,
                },
              ])
            }
            // No delegations for other scopes
            return createDelegationResponse([])
          }

          // For other users, delegate to original mock implementation
          const mockService = new MockDelegationsService()
          const result = mockService.delegationsControllerGetDelegationRecords({
            xQueryNationalId,
            scopes,
          })
          return createDelegationResponse(result.data)
        })

      // Mock user profile for test user
      jest
        .spyOn(userProfileApi, 'userProfileControllerFindUserProfile')
        .mockReturnValueOnce(
          Promise.resolve({
            nationalId: testUserNationalId,
            email: 'test@test.com',
            emailVerified: true,
            documentNotifications: true,
            emailNotifications: true,
          } as UserProfileDto),
        )

      // Mock actor profiles
      const actorProfileSpy = jest
        .spyOn(userProfileApi, 'userProfileControllerGetActorProfile')
        .mockImplementation(async ({ xParamToNationalId }) => {
          if (
            xParamToNationalId === actorWithDocumentsScope ||
            xParamToNationalId === actorWithOtherScope
          ) {
            return {
              fromNationalId: testUserNationalId,
              email: `${xParamToNationalId}@test.com`,
              emailVerified: true,
              documentNotifications: true,
              emailNotifications: true,
            } as ActorProfileDto
          }
          return undefined as unknown as ActorProfileDto
        })

      // Spy on queue.add to verify actor notifications
      const queueAddSpy = jest.spyOn(queue, 'add')

      // Mock template with documents scope
      const documentsScope = '@island.is/documents'
      jest
        .spyOn(notificationsService, 'getTemplate')
        .mockReturnValue(
          Promise.resolve(getMockHnippTemplate({ scope: documentsScope })),
        )

      // Add a message for the test user
      await queue.add({
        recipient: testUserNationalId,
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
      })

      // Wait for processing
      await wait(3)

      // Verify user notification was created
      const userNotifications = await notificationModel.findAll({
        where: { recipient: testUserNationalId },
      })
      expect(userNotifications).toHaveLength(1)
      const userNotification = userNotifications[0]
      expect(userNotification.scope).toBe(documentsScope)

      // Verify actor notifications were queued ONLY for the actor with documents scope
      const queueAddCalls = queueAddSpy.mock.calls
      const actorNotificationQueueCalls = queueAddCalls.filter((call) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const message = call[0] as any
        return (
          message.onBehalfOf &&
          message.rootMessageId &&
          message.rootMessageId === userNotification.messageId
        )
      })

      // Should have exactly one actor notification (for documents scope delegation)
      expect(actorNotificationQueueCalls).toHaveLength(1)

      // Verify it's for the correct actor (documents scope)
      const actorNotificationMessage =
        actorNotificationQueueCalls[0][0] as InternalCreateHnippNotificationDto
      expect(actorNotificationMessage.recipient).toBe(actorWithDocumentsScope)
      expect(actorNotificationMessage.onBehalfOf?.nationalId).toBe(
        testUserNationalId,
      )

      // Verify it's NOT for the actor with other scope
      const otherScopeActorNotifications = actorNotificationQueueCalls.filter(
        (call) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const message = call[0] as any
          return message.recipient === actorWithOtherScope
        },
      )
      expect(otherScopeActorNotifications).toHaveLength(0)

      // Verify the delegation API was called with the correct scope
      expect(getDelegationRecordsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          xQueryNationalId: testUserNationalId,
          scopes: documentsScope,
        }),
      )

      // Clean up
      getDelegationRecordsSpy.mockRestore()
      queueAddSpy.mockRestore()
      actorProfileSpy.mockRestore()
    })

    it('should create both user notification and actor notification and send email only to actor when onBehalfOf and rootMessageId are provided', async () => {
      // Clear email calls to isolate this test
      jest.clearAllMocks()

      // Re-setup actor profile mock with default implementation, since test 6 sets a custom
      // mockImplementation that may persist on the original jest.fn() after mockRestore()
      jest
        .spyOn(userProfileApi, 'userProfileControllerGetActorProfile')
        .mockImplementation(({ xParamToNationalId, include }) => {
          const profile = userProfiles.find(
            (u) => u.nationalId === xParamToNationalId,
          )
          return Promise.resolve({
            fromNationalId: profile?.nationalId ?? '',
            emailNotifications: profile?.emailNotifications ?? false,
            email: profile?.email,
            emailVerified: profile?.emailVerified ?? false,
            documentNotifications: profile?.documentNotifications ?? false,
            // This override persists for later tests, so it must keep
            // honouring what the actor profile preference tests toggle
            ...getMockActorPreferences(include),
          } as ActorProfileDto)
        })

      // First, create the root user notification (this would have been created by the original message)
      const rootUserNotification = await notificationModel.create({
        messageId: randomUUID(),
        recipient: userWithDelegations.nationalId,
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
        scope: '@island.is/documents',
        wasSent: true,
      })

      // Now add an actor notification to the queue (with onBehalfOf and rootMessageId)
      // This simulates what happens when a delegation holder needs to be notified
      await queue.add({
        recipient: userWithNoDelegations.nationalId, // Actor (delegation holder)
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
        rootMessageId: rootUserNotification.messageId,
        onBehalfOf: {
          nationalId: userWithDelegations.nationalId, // Original recipient
          name: userWithDelegations.name,
        },
      })

      // Wait for actor notification to be processed
      await wait(4)

      // Verify user notification exists (the root one, created separately)
      const userNotifications = await notificationModel.findAll({
        where: { messageId: rootUserNotification.messageId },
      })
      expect(userNotifications).toHaveLength(1)

      // Verify actor notification was created
      // Find the actor notification by userNotificationId and recipient
      const actorNotification = await actorNotificationModel.findOne({
        where: {
          userNotificationId: rootUserNotification.id,
          recipient: userWithNoDelegations.nationalId,
        },
      })
      expect(actorNotification).toBeDefined()

      // Verify actor notification has correct structure
      expect(actorNotification?.messageId).toBeDefined()
      expect(actorNotification?.userNotificationId).toBe(
        rootUserNotification.id,
      )
      expect(actorNotification?.recipient).toBe(
        userWithNoDelegations.nationalId,
      )

      // Verify actor notification only has required fields (no redundant fields)
      const actorNotificationData = actorNotification?.toJSON()
      expect(actorNotificationData).not.toHaveProperty('rootMessageId')
      expect(actorNotificationData).not.toHaveProperty('onBehalfOfNationalId')
      expect(actorNotificationData).not.toHaveProperty('scope')
      expect(actorNotificationData).not.toHaveProperty('updated')

      // Verify email was sent ONLY to the actor (not to the original recipient)
      const emailCalls = (emailService.sendEmail as jest.Mock).mock.calls

      // Should have sent at least one email (to the actor)
      expect(emailCalls.length).toBeGreaterThan(0)

      // Find email sent to actor
      const actorEmailCall = emailCalls.find(
        (call) => call[0].to.address === userWithNoDelegations.email,
      )
      expect(actorEmailCall).toBeDefined()

      // Verify NO email was sent to the original recipient (userWithDelegations)
      // when processing the actor notification
      const originalRecipientEmailCalls = emailCalls.filter(
        (call) => call[0].to.address === userWithDelegations.email,
      )
      expect(originalRecipientEmailCalls).toHaveLength(0)

      // Verify actor profile was fetched
      expect(
        userProfileApi.userProfileControllerGetActorProfile,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          xParamToNationalId: userWithNoDelegations.nationalId,
          xParamFromNationalId: userWithDelegations.nationalId,
        }),
      )

      // Verify push notification was NOT sent (actor notifications only send emails)
      const pushNotificationCalls = (
        notificationDispatch.sendPushNotification as jest.Mock
      ).mock.calls
      const actorPushNotificationCall = pushNotificationCalls.find(
        (call) => call[0].nationalId === userWithNoDelegations.nationalId,
      )
      expect(actorPushNotificationCall).toBeUndefined()
    })
  })

  describe('Notification senders', () => {
    const senderId = createNationalId('company')
    const otherSenderId = createNationalId('company')
    const dashedSenderId = `${senderId.slice(0, 6)}-${senderId.slice(6)}`

    const mockTemplateCategory = (
      labels: { is?: string; en?: string },
      priorityType?: HnippTemplatePriorityType,
      sourceType?: HnippTemplateSourceType,
    ) =>
      jest
        .spyOn(notificationsService, 'getTemplate')
        .mockImplementation(async (_templateId, locale) =>
          getMockHnippTemplate({
            hnippCategory: locale === 'en' ? labels.en : labels.is,
            hnippCategoryIs: labels.is,
            priorityType,
            sourceType,
          }),
        )

    const addToQueueWithSender = async (
      recipient: string,
      senderId?: string,
      templateId = mockTemplateId,
    ) => {
      await queue.add({
        recipient,
        senderId,
        templateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
      })

      // give the worker some time to process the message
      await wait(2)
    }

    it('should record the sender when a notification with a senderId is created', async () => {
      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)

      const senders = await userNotificationSenderModel.findAll()
      expect(senders).toHaveLength(1)
      expect(senders[0]).toMatchObject({
        recipient: userWithNoDelegations.nationalId,
        senderId,
        templateId: mockTemplateId,
        category: null,
        priorityType: null,
        sourceType: 'General',
      })
    })

    it('should record the same sender only once, also when its id is dashed', async () => {
      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)
      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)
      await addToQueueWithSender(
        userWithNoDelegations.nationalId,
        dashedSenderId,
      )

      const notifications = await notificationModel.findAll({
        where: { recipient: userWithNoDelegations.nationalId },
      })
      expect(notifications).toHaveLength(3)

      const senders = await userNotificationSenderModel.findAll()
      expect(senders).toHaveLength(1)
      expect(senders[0].senderId).toBe(senderId)
    })

    it('should record each sender the recipient receives notifications from', async () => {
      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)
      await addToQueueWithSender(
        userWithNoDelegations.nationalId,
        otherSenderId,
      )

      const senders = await userNotificationSenderModel.findAll({
        where: { recipient: userWithNoDelegations.nationalId },
      })
      expect(senders.map((sender) => sender.senderId).sort()).toEqual(
        [senderId, otherSenderId].sort(),
      )
    })

    it('should not record a sender when the notification has no senderId', async () => {
      await addToQueueWithSender(userWithNoDelegations.nationalId)

      const notifications = await notificationModel.findAll({
        where: { recipient: userWithNoDelegations.nationalId },
      })
      expect(notifications).toHaveLength(1)
      expect(await userNotificationSenderModel.count()).toBe(0)
    })

    it('should not record the sender for delegation holders receiving actor notifications', async () => {
      await addToQueueWithSender(userWithDelegations.nationalId, senderId)

      // Wait for the queued actor notifications to be processed
      await wait(2)

      const actorNotifications = await actorNotificationModel.findAll()
      expect(actorNotifications.length).toBeGreaterThan(0)

      const senders = await userNotificationSenderModel.findAll()
      expect(senders).toHaveLength(1)
      expect(senders[0]).toMatchObject({
        recipient: userWithDelegations.nationalId,
        senderId,
      })
    })

    it('should record the sender for the represented user, not the actor, when onBehalfOf is provided without rootMessageId', async () => {
      await queue.add({
        recipient: userWithNoDelegations.nationalId, // The actor
        senderId,
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
        onBehalfOf: {
          nationalId: userWithDelegations.nationalId,
          name: userWithDelegations.name,
        },
      })
      await wait(3)

      const senders = await userNotificationSenderModel.findAll()
      expect(senders).toHaveLength(1)
      expect(senders[0]).toMatchObject({
        recipient: userWithDelegations.nationalId,
        senderId,
      })
    })

    it('should record the slugified Icelandic category', async () => {
      mockTemplateCategory({ is: 'Heilbrigðismál', en: 'Health' })

      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)

      const senders = await userNotificationSenderModel.findAll()
      expect(senders).toHaveLength(1)
      expect(senders[0]).toMatchObject({
        recipient: userWithNoDelegations.nationalId,
        senderId,
        category: 'heilbrigdismal',
      })
    })

    it('should record the priority type of the template', async () => {
      mockTemplateCategory({ is: 'Heilbrigðismál' }, 'Actionable')

      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)

      const senders = await userNotificationSenderModel.findAll()
      expect(senders).toHaveLength(1)
      expect(senders[0].priorityType).toBe('Actionable')
    })

    it('should record the source type of the template on the sender and the notification', async () => {
      mockTemplateCategory({ is: 'Heilbrigðismál' }, 'Actionable', 'Event')

      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)

      const senders = await userNotificationSenderModel.findAll()
      expect(senders).toHaveLength(1)
      expect(senders[0].sourceType).toBe('Event')

      const notifications = await notificationModel.findAll({
        where: { recipient: userWithNoDelegations.nationalId },
      })
      expect(notifications).toHaveLength(1)
      expect(notifications[0].sourceType).toBe('Event')
    })

    it('should store the deadline on the notification, and null without one', async () => {
      const deadline = '2026-12-01T16:00:00.000Z'
      await queue.add({
        recipient: userWithNoDelegations.nationalId,
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
        deadline,
      })
      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)

      // The two jobs may be stored in either order
      const notifications = await notificationModel.findAll({
        where: { recipient: userWithNoDelegations.nationalId },
      })
      expect(notifications).toHaveLength(2)
      expect(
        notifications.map((n) => n.deadline?.toISOString() ?? null),
      ).toEqual(expect.arrayContaining([deadline, null]))
    })

    it('should forward the deadline to delegation holders', async () => {
      const deadline = '2026-12-01T16:00:00.000Z'
      const queueAddSpy = jest.spyOn(queue, 'add')

      await queue.add({
        recipient: userWithDelegations.nationalId,
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
        deadline,
      })
      await wait(3)

      const delegationMessages = queueAddSpy.mock.calls
        .map(([message]) => message as InternalCreateHnippNotificationDto)
        .filter((message) => message.rootMessageId)
      expect(delegationMessages.length).toBeGreaterThan(0)
      delegationMessages.forEach((message) =>
        expect(message.deadline).toBe(deadline),
      )
    })

    it('should record each template of a sender separately', async () => {
      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)
      mockTemplateCategory({ is: 'Heilbrigðismál', en: 'Health' })
      await addToQueueWithSender(
        userWithNoDelegations.nationalId,
        senderId,
        'HNIPP.DEMO.OTHER_ID',
      )
      await addToQueueWithSender(
        userWithNoDelegations.nationalId,
        senderId,
        'HNIPP.DEMO.OTHER_ID',
      )

      const senders = await userNotificationSenderModel.findAll({
        where: { recipient: userWithNoDelegations.nationalId },
        order: [['templateId', 'ASC']],
      })
      expect(
        senders.map(({ templateId, category }) => ({ templateId, category })),
      ).toEqual([
        { templateId: mockTemplateId, category: null },
        { templateId: 'HNIPP.DEMO.OTHER_ID', category: 'heilbrigdismal' },
      ])
    })

    it('should keep the latest category, priority type and source type of a template', async () => {
      mockTemplateCategory({ is: 'Heilbrigðismál' }, 'Informative', 'General')
      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)

      mockTemplateCategory({ is: 'Skattar' }, 'Actionable', 'Mail')
      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)

      const senders = await userNotificationSenderModel.findAll()
      expect(senders).toHaveLength(1)
      expect(senders[0]).toMatchObject({
        templateId: mockTemplateId,
        category: 'skattar',
        priorityType: 'Actionable',
        sourceType: 'Mail',
      })
    })

    it("should record an explicit 'Almennt' category as uncategorized", async () => {
      mockTemplateCategory({ is: 'Almennt', en: 'General' })

      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)
      mockTemplateCategory({})
      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)

      const senders = await userNotificationSenderModel.findAll()
      expect(senders).toHaveLength(1)
      expect(senders[0].category).toBeNull()
    })

    it('should still write and deliver the notification when recording the sender fails', async () => {
      const bulkCreateSpy = jest
        .spyOn(userNotificationSenderModel, 'bulkCreate')
        .mockRejectedValueOnce(new Error('DB write error'))

      await addToQueueWithSender(userWithNoDelegations.nationalId, senderId)

      expect(bulkCreateSpy).toHaveBeenCalled()

      const notifications = await notificationModel.findAll({
        where: { recipient: userWithNoDelegations.nationalId },
      })
      expect(notifications).toHaveLength(1)
      expect(await userNotificationSenderModel.count()).toBe(0)

      expect(emailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: expect.objectContaining({
            address: userWithNoDelegations.email,
          }),
        }),
      )
      expect(notificationDispatch.sendPushNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          nationalId: userWithNoDelegations.nationalId,
          userNotificationId: notifications[0].id,
        }),
      )

      bulkCreateSpy.mockRestore()
    })
  })

  describe('Blocked sender categories', () => {
    const recipient = userWithNoDelegations.nationalId
    const senderId = createNationalId('company')
    const otherSenderId = createNationalId('company')
    const dashedSenderId = `${senderId.slice(0, 6)}-${senderId.slice(6)}`

    const block = (blockedSenderId: string, category: string) => {
      mockBlockedCategories = [
        {
          key: `${blockedSenderId}-${category}`,
          senderId: blockedSenderId,
          category,
          categoryLabel: { is: category },
        },
      ]
    }

    const expectIncludesSettings = (included: boolean) =>
      expect(
        MockV2UsersApi.userProfileControllerFindUserProfile,
      ).toHaveBeenCalledWith({
        xParamNationalId: recipient,
        include: included
          ? [UserProfileInclude.NotificationSettings]
          : undefined,
      })

    const mockCategory = (
      isLabel?: string,
      overrides: Partial<ReturnType<typeof getMockHnippTemplate>> = {},
    ) =>
      jest.spyOn(notificationsService, 'getTemplate').mockResolvedValue(
        getMockHnippTemplate({
          hnippCategory: isLabel,
          hnippCategoryIs: isLabel,
          ...overrides,
        }),
      )

    const send = async ({
      sender = senderId,
      urgent,
    }: { sender?: string; urgent?: boolean } = {}) => {
      await queue.add({
        recipient,
        senderId: sender,
        templateId: mockTemplateId,
        urgent,
        args: [{ key: 'organization', value: 'Test Crew' }],
      })
      await wait(2)
    }

    const expectDelivered = async (wasSent: boolean) => {
      const notifications = await notificationModel.findAll({
        where: { recipient },
      })
      expect(notifications).toHaveLength(1)
      expect(notifications[0].wasSent).toBe(wasSent)
      if (wasSent) {
        expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
        expect(notificationDispatch.sendPushNotification).toHaveBeenCalledTimes(
          1,
        )
      } else {
        expect(emailService.sendEmail).not.toHaveBeenCalled()
        expect(notificationDispatch.sendPushNotification).not.toHaveBeenCalled()
      }
    }

    // Sends with the given blocking flags overridden; true, false or an error
    // to reject the lookup with. Other flags keep their mocked values.
    const sendWithFlags = async (
      flags: { categories?: boolean | Error; senders?: boolean | Error },
      options?: Parameters<typeof send>[0],
    ) => {
      const overrides = new Map<Features, boolean | Error | undefined>([
        [Features.isNotificationBlockedCategoriesEnabled, flags.categories],
        [Features.isNotificationBlockedSendersEnabled, flags.senders],
      ])
      const featureFlagService = app.get(FeatureFlagService)
      const getValue = featureFlagService.getValue.bind(featureFlagService)
      const getValueSpy = jest
        .spyOn(featureFlagService, 'getValue')
        .mockImplementation((feature, defaultValue, user) => {
          const override = overrides.get(feature)
          if (override instanceof Error) {
            return Promise.reject(override)
          }
          return override === undefined
            ? getValue(feature, defaultValue, user)
            : Promise.resolve(override)
        })

      try {
        await send(options)
      } finally {
        getValueSpy.mockRestore()
      }
    }

    afterEach(() => {
      mockBlockedCategories = []
      mockBlockedSenders = []
    })

    it('should not deliver when the sender and category are blocked', async () => {
      mockCategory('Heilbrigðismál')
      block(senderId, 'heilbrigdismal')

      await send()

      await expectDelivered(false)
      expectIncludesSettings(true)
    })

    it('should ignore blocked categories when the feature flags are disabled', async () => {
      mockCategory('Heilbrigðismál')
      block(senderId, 'heilbrigdismal')

      await sendWithFlags({ categories: false, senders: false })

      await expectDelivered(true)
      expectIncludesSettings(false)
    })

    it('should deliver without notification settings when the feature flag lookups fail', async () => {
      const error = new Error('feature flag service unavailable')
      mockCategory('Heilbrigðismál')
      block(senderId, 'heilbrigdismal')

      await sendWithFlags({ categories: error, senders: error })

      await expectDelivered(true)
      expectIncludesSettings(false)
    })

    it('should ignore blocked categories when only the senders feature flag is enabled', async () => {
      mockCategory('Heilbrigðismál')
      block(senderId, 'heilbrigdismal')

      await sendWithFlags({ categories: false })

      await expectDelivered(true)
      expectIncludesSettings(true)
    })

    it('should match a dashed sender id', async () => {
      mockCategory('Heilbrigðismál')
      block(senderId, 'heilbrigdismal')

      await send({ sender: dashedSenderId })

      await expectDelivered(false)
    })

    it('should treat a template without a category as almennt', async () => {
      mockCategory(undefined)
      block(senderId, 'almennt')

      await send()

      await expectDelivered(false)
    })

    it('should deliver when another category is blocked for the sender', async () => {
      mockCategory('Heilbrigðismál')
      block(senderId, 'skattar')

      await send()

      await expectDelivered(true)
    })

    it('should deliver when the category is blocked for another sender', async () => {
      mockCategory('Heilbrigðismál')
      block(otherSenderId, 'heilbrigdismal')

      await send()

      await expectDelivered(true)
    })

    it('should deliver urgent notifications even when the category is blocked', async () => {
      mockCategory('Heilbrigðismál')
      block(senderId, 'heilbrigdismal')

      await send({ urgent: true })

      await expectDelivered(true)
      expectIncludesSettings(false)
    })

    it('should not look up settings when the notification has no sender', async () => {
      mockCategory('Heilbrigðismál')

      await queue.add({
        recipient,
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
      })
      await wait(2)

      await expectDelivered(true)
      expectIncludesSettings(false)
    })

    describe('Blocked senders', () => {
      beforeEach(() => {
        mockCategory('Heilbrigðismál')
        mockBlockedSenders = [{ senderId }]
      })

      it('should not deliver when the sender is blocked', async () => {
        await send()

        await expectDelivered(false)
        expectIncludesSettings(true)
      })

      it('should deliver when the senders feature flag is disabled', async () => {
        await sendWithFlags({ senders: false })

        await expectDelivered(true)
      })

      it('should deliver urgent notifications even when the sender is blocked', async () => {
        await send({ urgent: true })

        await expectDelivered(true)
        expectIncludesSettings(false)
      })
    })

    it('should still send SMS for templates with smsDelivery ALWAYS but no email or push', async () => {
      mockCategory('Heilbrigðismál', {
        priorityType: 'Informative',
        smsDelivery: 'ALWAYS',
      })
      block(senderId, 'heilbrigdismal')

      await send()
      await wait(5)

      await expectDelivered(false)
      const calledNumbers = (smsService.sendSms as jest.Mock).mock.calls.map(
        (call) => call[0],
      )
      expect(calledNumbers).toContain(userWithNoDelegations.mobilePhoneNumber)
    })

    it('should not send SMS for OPT_IN templates', async () => {
      mockCategory('Heilbrigðismál', {
        priorityType: 'Informative',
        smsDelivery: 'OPT_IN',
      })
      block(senderId, 'heilbrigdismal')

      await send()
      await wait(5)

      await expectDelivered(false)
      expect(smsService.sendSms).not.toHaveBeenCalled()
    })
  })

  describe('Actor profile preferences', () => {
    const delegator = userWithDelegations
    const delegate = userWithNoDelegations

    // Enqueues the actor message directly, isolating the actor profile filter
    // from the fan-out from the delegator.
    const sendToActor = async ({
      urgent,
      senderId,
      forceSmsToMinorGuardian,
    }: {
      urgent?: boolean
      senderId?: string
      forceSmsToMinorGuardian?: boolean
    } = {}) => {
      const root = await notificationModel.create({
        messageId: randomUUID(),
        recipient: delegator.nationalId,
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
        scope: '@island.is/documents',
        wasSent: true,
      })

      await queue.add({
        recipient: delegate.nationalId,
        senderId,
        templateId: mockTemplateId,
        urgent,
        args: [{ key: 'organization', value: 'Test Crew' }],
        rootMessageId: root.messageId,
        forceSmsToMinorGuardian,
        onBehalfOf: { nationalId: delegator.nationalId, name: delegator.name },
      })
      await wait(5)

      return actorNotificationModel.findOne({
        where: { recipient: delegate.nationalId },
      })
    }

    describe('onlyActionablePriorityNotifications', () => {
      beforeEach(() => {
        mockActorOnlyActionable = true
        jest
          .spyOn(notificationsService, 'getTemplate')
          .mockResolvedValue(
            getMockHnippTemplate({ priorityType: 'Informative' }),
          )
      })

      afterEach(() => {
        mockActorOnlyActionable = false
      })

      it('should not email the delegate an informative notification', async () => {
        const actorNotification = await sendToActor()

        expect(actorNotification?.wasSent).toBe(false)
        expect(emailService.sendEmail).not.toHaveBeenCalled()
      })

      it('should email the delegate an urgent notification', async () => {
        const actorNotification = await sendToActor({ urgent: true })

        expect(actorNotification?.wasSent).toBe(true)
        expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
      })
    })

    describe('blocked categories', () => {
      const senderId = createNationalId('company')

      beforeEach(() => {
        mockActorBlockedCategories = [
          {
            key: `${senderId}-heilbrigdismal`,
            senderId,
            category: 'heilbrigdismal',
            categoryLabel: { is: 'heilbrigdismal' },
          },
        ]
        jest.spyOn(notificationsService, 'getTemplate').mockResolvedValue(
          getMockHnippTemplate({
            hnippCategory: 'Heilbrigðismál',
            hnippCategoryIs: 'Heilbrigðismál',
          }),
        )
      })

      afterEach(() => {
        mockActorBlockedCategories = []
      })

      it('should not email the delegate when the actor profile blocks the category', async () => {
        const actorNotification = await sendToActor({ senderId })

        expect(actorNotification?.wasSent).toBe(false)
        expect(emailService.sendEmail).not.toHaveBeenCalled()
      })

      it('should email the delegate for urgent notifications despite the block', async () => {
        const actorNotification = await sendToActor({ senderId, urgent: true })

        expect(actorNotification?.wasSent).toBe(true)
        expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
      })

      it('should still send a forced minor-guardian SMS when the category is blocked', async () => {
        await sendToActor({ senderId, forceSmsToMinorGuardian: true })

        expect(emailService.sendEmail).not.toHaveBeenCalled()
        const calledNumbers = (smsService.sendSms as jest.Mock).mock.calls.map(
          (call) => call[0],
        )
        expect(calledNumbers).toContain(delegate.mobilePhoneNumber)
      })
    })

    describe('blocked senders', () => {
      const senderId = createNationalId('company')

      beforeEach(() => {
        mockActorBlockedSenders = [{ senderId }]
      })

      afterEach(() => {
        mockActorBlockedSenders = []
      })

      it('should not email the delegate when the actor profile blocks the sender', async () => {
        const actorNotification = await sendToActor({ senderId })

        expect(actorNotification?.wasSent).toBe(false)
        expect(emailService.sendEmail).not.toHaveBeenCalled()
      })

      it('should email the delegate for urgent notifications despite the block', async () => {
        const actorNotification = await sendToActor({ senderId, urgent: true })

        expect(actorNotification?.wasSent).toBe(true)
        expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('Health notifications to legal guardians', () => {
    const healthScope = '@island.is/health'

    const getActorMessages = (queueAddSpy: jest.SpyInstance) =>
      queueAddSpy.mock.calls
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((call) => call[0] as any)
        .filter((message) => message.onBehalfOf && message.rootMessageId)

    it('forces SMS delivery for all legal guardians of a child under 16', async () => {
      jest.clearAllMocks()
      const queueAddSpy = jest.spyOn(queue, 'add')
      jest
        .spyOn(notificationsService, 'getTemplate')
        .mockReturnValue(
          Promise.resolve(getMockHnippTemplate({ scope: healthScope })),
        )

      await addToQueue(childUnder16.nationalId)
      await wait(3)

      const actorMessages = getActorMessages(queueAddSpy)

      // Both legal guardians get their own queued message with the override set.
      expect(actorMessages).toHaveLength(2)
      expect(actorMessages.map((m) => m.recipient).sort()).toEqual(
        [legalGuardianOne.nationalId, legalGuardianTwo.nationalId].sort(),
      )
      expect(
        actorMessages.every((m) => m.forceSmsToMinorGuardian === true),
      ).toBe(true)

      queueAddSpy.mockRestore()
    })

    it('does not force SMS delivery for a plain LegalGuardian (non-minor) delegation', async () => {
      jest.clearAllMocks()
      const queueAddSpy = jest.spyOn(queue, 'add')
      jest
        .spyOn(notificationsService, 'getTemplate')
        .mockReturnValue(
          Promise.resolve(getMockHnippTemplate({ scope: healthScope })),
        )

      await addToQueue(childOver16.nationalId)
      await wait(3)

      const actorMessages = getActorMessages(queueAddSpy)

      expect(actorMessages.length).toBeGreaterThan(0)
      expect(
        actorMessages.every((m) => m.forceSmsToMinorGuardian === false),
      ).toBe(true)

      queueAddSpy.mockRestore()
    })

    it('does not force SMS delivery for non-legal-guardian delegations', async () => {
      jest.clearAllMocks()
      const queueAddSpy = jest.spyOn(queue, 'add')
      // Documents scope for the under-16 child resolves to a Custom delegation.
      jest
        .spyOn(notificationsService, 'getTemplate')
        .mockReturnValue(
          Promise.resolve(
            getMockHnippTemplate({ scope: '@island.is/documents' }),
          ),
        )

      await addToQueue(childUnder16.nationalId)
      await wait(3)

      const actorMessages = getActorMessages(queueAddSpy)

      expect(actorMessages.length).toBeGreaterThan(0)
      expect(
        actorMessages.every((m) => m.forceSmsToMinorGuardian === false),
      ).toBe(true)

      queueAddSpy.mockRestore()
    })

    it('sends an SMS to legal guardians who have not opted in', async () => {
      jest.clearAllMocks()
      jest
        .spyOn(notificationsService, 'getTemplate')
        .mockReturnValue(
          Promise.resolve(getMockHnippTemplate({ scope: healthScope })),
        )

      await addToQueue(childUnder16.nationalId)
      await wait(5)

      const calledNumbers = (smsService.sendSms as jest.Mock).mock.calls.map(
        (call) => call[0],
      )

      // Both guardians (smsNotifications: false) still receive the SMS.
      expect(calledNumbers).toContain(legalGuardianOne.mobilePhoneNumber)
      expect(calledNumbers).toContain(legalGuardianTwo.mobilePhoneNumber)
      // The child itself has not opted in and is not force-delivered, so no SMS.
      expect(calledNumbers).not.toContain(childUnder16.mobilePhoneNumber)
    })
  })

  describe('Sub-queue workers', () => {
    let emailSubQueue: QueueService
    let smsSubQueue: QueueService
    let pushSubQueue: QueueService

    beforeAll(() => {
      emailSubQueue = app.get(getQueueServiceToken('notifications-email'))
      smsSubQueue = app.get(getQueueServiceToken('notifications-sms'))
      pushSubQueue = app.get(getQueueServiceToken('notifications-push'))
    })

    it('should write an email delivery record to the database after sending email', async () => {
      const messageId = randomUUID()

      const notification = await notificationModel.create({
        messageId,
        recipient: userWithNoDelegations.nationalId,
        templateId: mockTemplateId,
        args: [],
        scope: '@island.is/documents',
        wasSent: true,
      })

      await emailSubQueue.add({
        messageId,
        userNotificationId: notification.id,
        recipientEmail: userWithNoDelegations.email ?? '',
        fullName: userWithNoDelegations.name,
        isEnglish: false,
        formattedTemplate: getMockHnippTemplate({}),
      } as EmailQueueMessage)

      await wait(2)

      const record = await notificationDeliveryModel.findOne({
        where: {
          userNotificationId: notification.id,
          channel: NotificationChannel.Email,
        },
      })
      expect(record).not.toBeNull()
      expect(record?.channel).toBe(NotificationChannel.Email)
      expect(record?.userNotificationId).toBe(notification.id)
      expect(record?.sentTo).toBe(userWithNoDelegations.email)
      expect(emailService.sendEmail).toHaveBeenCalled()
    })

    it('should write an SMS delivery record to the database after sending SMS', async () => {
      const messageId = randomUUID()

      const notification = await notificationModel.create({
        messageId,
        recipient: userWithNoDelegations.nationalId,
        templateId: mockTemplateId,
        args: [],
        scope: '@island.is/documents',
        wasSent: true,
      })

      await smsSubQueue.add({
        messageId,
        userNotificationId: notification.id,
        mobilePhoneNumber: userWithNoDelegations.mobilePhoneNumber ?? '',
        smsContent: 'Test SMS content',
      } as SmsQueueMessage)

      await wait(2)

      const record = await notificationDeliveryModel.findOne({
        where: {
          userNotificationId: notification.id,
          channel: NotificationChannel.Sms,
        },
      })
      expect(record).not.toBeNull()
      expect(record?.channel).toBe(NotificationChannel.Sms)
      expect(record?.userNotificationId).toBe(notification.id)
      expect(record?.sentTo).toBe(userWithNoDelegations.mobilePhoneNumber)
      expect(smsService.sendSms).toHaveBeenCalledWith(
        userWithNoDelegations.mobilePhoneNumber,
        'Test SMS content',
        { payer: undefined },
      )
    })

    it('should send SMS content as GSM-7 with URLs percent-encoded', async () => {
      const messageId = randomUUID()

      const notification = await notificationModel.create({
        messageId,
        recipient: userWithNoDelegations.nationalId,
        templateId: mockTemplateId,
        args: [],
        scope: '@island.is/documents',
      })

      await smsSubQueue.add({
        messageId,
        userNotificationId: notification.id,
        mobilePhoneNumber: userWithNoDelegations.mobilePhoneNumber ?? '',
        smsContent:
          'Guðrún Þórðardóttir: Nýtt skjal – „Pósthólf“ 📄\n\nSkoða nánar: \nhttps://island.is/leit?q=þjónusta',
      } as SmsQueueMessage)

      await wait(2)

      expect(smsService.sendSms).toHaveBeenCalledWith(
        userWithNoDelegations.mobilePhoneNumber,
        'Gudrun Thordardottir: Nytt skjal - "Postholf" \n\nSkoda nanar: \nhttps://island.is/leit?q=%C3%BEj%C3%B3nusta',
        { payer: undefined },
      )
    })

    it('should normalize phone numbers by stripping hyphens before sending SMS', async () => {
      const messageId = randomUUID()

      const notification = await notificationModel.create({
        messageId,
        recipient: userWithNoDelegations.nationalId,
        templateId: mockTemplateId,
        args: [],
        scope: '@island.is/documents',
        wasSent: true,
      })

      await smsSubQueue.add({
        messageId,
        userNotificationId: notification.id,
        mobilePhoneNumber: '+354-6916391',
        smsContent: 'Test SMS content',
      } as SmsQueueMessage)

      await wait(2)

      expect(smsService.sendSms).toHaveBeenCalledWith(
        '+3546916391',
        'Test SMS content',
        { payer: undefined },
      )

      const record = await notificationDeliveryModel.findOne({
        where: {
          userNotificationId: notification.id,
          channel: NotificationChannel.Sms,
        },
      })
      expect(record).not.toBeNull()
      expect(record?.sentTo).toBe('+3546916391')
    })

    it('should throw when Nova returns a message-level error', async () => {
      jest.spyOn(smsService, 'sendSms').mockResolvedValueOnce({
        success: true,
        messagesTotal: 1,
        messages: [
          {
            uuid: 'mock-uuid',
            to: '+3546916391',
            status: 'failed' as const,
            error: true,
            errorDetails: 'Invalid recipient',
            segmentsTotal: 0,
            timestampRequest: new Date().toISOString(),
          },
        ],
      })

      const messageId = randomUUID()

      const notification = await notificationModel.create({
        messageId,
        recipient: userWithNoDelegations.nationalId,
        templateId: mockTemplateId,
        args: [],
        scope: '@island.is/documents',
        wasSent: true,
      })

      await smsSubQueue.add({
        messageId,
        userNotificationId: notification.id,
        mobilePhoneNumber: '+354-6916391',
        smsContent: 'Test SMS content',
      } as SmsQueueMessage)

      await wait(2)

      // sendSms should have been called with the normalized number
      expect(smsService.sendSms).toHaveBeenCalledWith(
        '+3546916391',
        'Test SMS content',
        { payer: undefined },
      )

      // Should NOT write a delivery record when the message has an error
      const record = await notificationDeliveryModel.findOne({
        where: {
          userNotificationId: notification.id,
          channel: NotificationChannel.Sms,
        },
      })
      expect(record).toBeNull()
    })

    it('should call sendPushNotification with correct args including userNotificationId', async () => {
      const messageId = randomUUID()

      const notification = await notificationModel.create({
        messageId,
        recipient: userWithNoDelegations.nationalId,
        templateId: mockTemplateId,
        args: [],
        scope: '@island.is/documents',
        wasSent: true,
      })

      await pushSubQueue.add({
        messageId,
        userNotificationId: notification.id,
        nationalId: userWithNoDelegations.nationalId,
        notification: {
          title: 'Test title',
          externalBody: 'Test body',
          clickActionUrl: 'https://island.is',
        },
      } as PushQueueMessage)

      await wait(2)

      expect(notificationDispatch.sendPushNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          nationalId: userWithNoDelegations.nationalId,
          userNotificationId: notification.id,
          messageId,
        }),
      )
    })

    it('should still send the notification even when the delivery record DB write fails', async () => {
      jest
        .spyOn(notificationDeliveryModel, 'create')
        .mockRejectedValueOnce(new Error('DB write error'))

      const messageId = randomUUID()

      const notification = await notificationModel.create({
        messageId,
        recipient: userWithNoDelegations.nationalId,
        templateId: mockTemplateId,
        args: [],
        scope: '@island.is/documents',
        wasSent: true,
      })

      await emailSubQueue.add({
        messageId,
        userNotificationId: notification.id,
        recipientEmail: userWithNoDelegations.email ?? '',
        fullName: userWithNoDelegations.name,
        isEnglish: false,
        formattedTemplate: getMockHnippTemplate({}),
      } as EmailQueueMessage)

      await wait(2)

      // The email was still sent despite the DB failure
      expect(emailService.sendEmail).toHaveBeenCalled()

      // No delivery record was written due to the DB error
      const record = await notificationDeliveryModel.findOne({
        where: {
          userNotificationId: notification.id,
          channel: NotificationChannel.Email,
        },
      })
      expect(record).toBeNull()
    })
  })

  describe('when user declines informational notification', () => {
    // userWhoDeclinesInformationalNotifications has
    // onlyActionablePriorityNotifications set, so notificationsWorker.service.ts
    // should suppress non-urgent notifications whose template isn't Actionable.
    const recipient = userWhoDeclinesInformationalNotifications.nationalId

    describe.each<{
      isUrgent: boolean
      priorityType: HnippTemplatePriorityType
      shouldSend: boolean
    }>([
      { isUrgent: true, priorityType: 'Informative', shouldSend: true },
      { isUrgent: true, priorityType: 'Actionable', shouldSend: true },
      { isUrgent: true, priorityType: 'Important', shouldSend: true },
      { isUrgent: true, priorityType: undefined, shouldSend: true },
      { isUrgent: false, priorityType: 'Informative', shouldSend: false },
      { isUrgent: false, priorityType: 'Actionable', shouldSend: true },
      { isUrgent: false, priorityType: 'Important', shouldSend: false },
      { isUrgent: false, priorityType: undefined, shouldSend: false },
    ])(
      'and given notification urgency is $isUrgent and template priority is $priorityType',
      ({ isUrgent, priorityType, shouldSend }) => {
        beforeEach(() => {
          jest
            .spyOn(notificationsService, 'getTemplate')
            .mockReturnValue(
              Promise.resolve(getMockHnippTemplate({ priorityType })),
            )
        })

        it(`should ${
          shouldSend ? 'send' : 'not send'
        } notifications`, async () => {
          await addToQueue(recipient, isUrgent)

          if (shouldSend) {
            expect(emailService.sendEmail).toHaveBeenCalledTimes(1)
            expect(
              notificationDispatch.sendPushNotification,
            ).toHaveBeenCalledTimes(1)
          } else {
            expect(emailService.sendEmail).not.toHaveBeenCalled()
            expect(
              notificationDispatch.sendPushNotification,
            ).not.toHaveBeenCalled()
          }
        })
      },
    )

    it('should still send SMS for templates with smsDelivery ALWAYS but no email or push', async () => {
      jest.clearAllMocks()
      jest.spyOn(notificationsService, 'getTemplate').mockReturnValue(
        Promise.resolve(
          getMockHnippTemplate({
            priorityType: 'Informative',
            smsDelivery: 'ALWAYS',
          }),
        ),
      )

      await addToQueue(recipient, false)
      await wait(5)

      const calledNumbers = (smsService.sendSms as jest.Mock).mock.calls.map(
        (call) => call[0],
      )
      expect(calledNumbers).toContain(
        userWhoDeclinesInformationalNotifications.mobilePhoneNumber,
      )
      expect(emailService.sendEmail).not.toHaveBeenCalled()
      expect(notificationDispatch.sendPushNotification).not.toHaveBeenCalled()
    })

    it('should not send SMS for OPT_IN templates', async () => {
      jest.clearAllMocks()
      jest.spyOn(notificationsService, 'getTemplate').mockReturnValue(
        Promise.resolve(
          getMockHnippTemplate({
            priorityType: 'Informative',
            smsDelivery: 'OPT_IN',
          }),
        ),
      )

      await addToQueue(recipient, false)
      await wait(5)

      const calledNumbers = (smsService.sendSms as jest.Mock).mock.calls.map(
        (call) => call[0],
      )
      expect(calledNumbers).not.toContain(
        userWhoDeclinesInformationalNotifications.mobilePhoneNumber,
      )
    })
  })

  // Delegates will be handled specfically and these test might become relevant
  // when the logic for them has been decided.
  describe.skip('when a delegate declines informational notification', () => {
    // The delegate is the end receiver, so their own
    // onlyActionablePriorityNotifications decides, not the delegator's.
    const delegator = userWithDelegations
    const unrestrictedDelegate = userWithNoDelegations
    const restrictedDelegate = delegateWhoDeclinesInformationalNotifications

    const sentEmailAddresses = () =>
      (emailService.sendEmail as jest.Mock).mock.calls.map(
        (call) => call[0].to.address,
      )

    const sentSmsNumbers = () =>
      (smsService.sendSms as jest.Mock).mock.calls.map((call) => call[0])

    // Enqueues the actor message directly, isolating the delegate decision
    // from the fan-out in handleSendingNotificationsToDelegations.
    const addActorToQueue = async ({
      delegate,
      urgent,
      forceSmsToMinorGuardian,
    }: {
      delegate: typeof unrestrictedDelegate
      urgent?: boolean
      forceSmsToMinorGuardian?: boolean
    }) => {
      const root = await notificationModel.create({
        messageId: randomUUID(),
        recipient: delegator.nationalId,
        templateId: mockTemplateId,
        args: [{ key: 'organization', value: 'Test Crew' }],
        scope: '@island.is/documents',
        wasSent: true,
      })

      await queue.add({
        recipient: delegate.nationalId,
        templateId: mockTemplateId,
        urgent,
        args: [{ key: 'organization', value: 'Test Crew' }],
        rootMessageId: root.messageId,
        forceSmsToMinorGuardian,
        onBehalfOf: {
          nationalId: delegator.nationalId,
          name: delegator.name,
        },
      })

      await wait(5)
    }

    describe.each<{
      delegateRestricted: boolean
      isUrgent: boolean
      priorityType: HnippTemplatePriorityType
      emailSent: boolean
    }>([
      {
        delegateRestricted: false,
        isUrgent: false,
        priorityType: 'Informative',
        emailSent: true,
      },
      {
        delegateRestricted: false,
        isUrgent: false,
        priorityType: undefined,
        emailSent: true,
      },
      {
        delegateRestricted: true,
        isUrgent: true,
        priorityType: 'Informative',
        emailSent: true,
      },
      {
        delegateRestricted: true,
        isUrgent: false,
        priorityType: 'Actionable',
        emailSent: true,
      },
      {
        delegateRestricted: true,
        isUrgent: false,
        priorityType: 'Informative',
        emailSent: false,
      },
      {
        delegateRestricted: true,
        isUrgent: false,
        priorityType: undefined,
        emailSent: false,
      },
    ])(
      'email: delegateRestricted $delegateRestricted, urgent $isUrgent, priority $priorityType',
      ({ delegateRestricted, isUrgent, priorityType, emailSent }) => {
        it(`should ${
          emailSent ? 'send' : 'not send'
        } email to the delegate`, async () => {
          const delegate = delegateRestricted
            ? restrictedDelegate
            : unrestrictedDelegate
          jest
            .spyOn(notificationsService, 'getTemplate')
            .mockReturnValue(
              Promise.resolve(getMockHnippTemplate({ priorityType })),
            )

          await addActorToQueue({ delegate, urgent: isUrgent })

          if (emailSent) {
            expect(sentEmailAddresses()).toContain(delegate.email)
          } else {
            expect(sentEmailAddresses()).not.toContain(delegate.email)
          }
        })
      },
    )

    describe.each<{
      smsDelivery: string
      delegateRestricted: boolean
      forceSmsToMinorGuardian: boolean
      smsSent: boolean
    }>([
      {
        smsDelivery: 'OPT_IN',
        delegateRestricted: false,
        forceSmsToMinorGuardian: false,
        smsSent: true,
      },
      {
        smsDelivery: 'OPT_IN',
        delegateRestricted: true,
        forceSmsToMinorGuardian: false,
        smsSent: false,
      },
      {
        smsDelivery: 'OPT_IN',
        delegateRestricted: true,
        forceSmsToMinorGuardian: true,
        smsSent: true,
      },
      {
        smsDelivery: 'ALWAYS',
        delegateRestricted: true,
        forceSmsToMinorGuardian: false,
        smsSent: true,
      },
    ])(
      'sms: $smsDelivery, delegateRestricted $delegateRestricted, forced $forceSmsToMinorGuardian',
      ({
        smsDelivery,
        delegateRestricted,
        forceSmsToMinorGuardian,
        smsSent,
      }) => {
        it(`should ${
          smsSent ? 'send' : 'not send'
        } SMS to the delegate`, async () => {
          const delegate = delegateRestricted
            ? restrictedDelegate
            : unrestrictedDelegate
          jest.spyOn(notificationsService, 'getTemplate').mockReturnValue(
            Promise.resolve(
              getMockHnippTemplate({
                priorityType: 'Informative',
                smsDelivery,
              }),
            ),
          )

          await addActorToQueue({ delegate, forceSmsToMinorGuardian })

          if (smsSent) {
            expect(sentSmsNumbers()).toContain(delegate.mobilePhoneNumber)
          } else {
            expect(sentSmsNumbers()).not.toContain(delegate.mobilePhoneNumber)
          }
        })
      },
    )

    describe('fan-out from the delegator', () => {
      beforeEach(() => {
        jest
          .spyOn(notificationsService, 'getTemplate')
          .mockReturnValue(
            Promise.resolve(
              getMockHnippTemplate({ priorityType: 'Informative' }),
            ),
          )
      })

      it('should still notify an unrestricted delegate when the delegator is restricted', async () => {
        await addToQueue(restrictedDelegatorWithDelegate.nationalId)
        await wait(4)

        expect(sentEmailAddresses()).not.toContain(
          restrictedDelegatorWithDelegate.email,
        )
        expect(sentEmailAddresses()).toContain(unrestrictedDelegate.email)
      })

      it('should not notify a restricted delegate when the delegator is unrestricted', async () => {
        await addToQueue(delegatorWithRestrictedDelegate.nationalId)
        await wait(4)

        expect(sentEmailAddresses()).toContain(
          delegatorWithRestrictedDelegate.email,
        )
        expect(sentEmailAddresses()).not.toContain(restrictedDelegate.email)
      })
    })
  })
})
