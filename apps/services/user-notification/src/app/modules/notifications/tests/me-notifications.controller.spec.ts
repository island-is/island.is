import { getModelToken } from '@nestjs/sequelize'
import request from 'supertest'

import {
  createCurrentUser,
  createNationalId,
} from '@island.is/testing/fixtures'
import {
  getRequestMethod,
  setupApp,
  setupAppWithoutAuth,
  TestApp,
  TestEndpointOptions,
} from '@island.is/testing/nest'

import { AppModule } from '../../../app.module'
import { SequelizeConfigService } from '../../../sequelizeConfig.service'
import { DocumentsScope } from '@island.is/auth/scopes'
import { AuthDelegationType } from '@island.is/shared/types'
import { CmsService } from '@island.is/clients/cms'
import { randomUUID } from 'crypto'
import { UserNotificationSender } from '../user-notification-sender.model'
import { Notification } from '../notification.model'
import { ActorNotification } from '../actor-notification.model'

beforeAll(async () => {
  process.env.INIT_SCHEMA = 'true' // Disabling Firebase init
})

describe('MeNotificationsController - No Auth', () => {
  it.each`
    method     | endpoint
    ${'GET'}   | ${'/v1/me/notifications'}
    ${'GET'}   | ${'/v1/me/notifications/some-notification-id'}
    ${'GET'}   | ${'/v1/me/notifications/unread-count'}
    ${'GET'}   | ${'/v1/me/notifications/unseen-count'}
    ${'GET'}   | ${'/v1/me/notifications/categories'}
    ${'PATCH'} | ${'/v1/me/notifications/some-notification-id'}
    ${'POST'}  | ${'/v1/me/notifications/mark-all-as-seen'}
    ${'POST'}  | ${'/v1/me/notifications/mark-all-as-read'}
  `(
    '$method $endpoint should return 401 when user is unauthenticated',
    async ({ method, endpoint }: TestEndpointOptions) => {
      //Arrange
      const app = await setupAppWithoutAuth({
        AppModule: AppModule,
        SequelizeConfigService: SequelizeConfigService,
      })
      const server = request(app.getHttpServer())

      //Act
      const res = await getRequestMethod(server, method)(endpoint)

      //Assert
      expect(res.status).toEqual(401)

      app.cleanUp()
    },
  )
})

describe('MeNotificationsController - With Auth No Scope', () => {
  it.each`
    method     | endpoint
    ${'GET'}   | ${'/v1/me/notifications'}
    ${'GET'}   | ${'/v1/me/notifications/some-notification-id'}
    ${'GET'}   | ${'/v1/me/notifications/unread-count'}
    ${'GET'}   | ${'/v1/me/notifications/unseen-count'}
    ${'GET'}   | ${'/v1/me/notifications/categories'}
    ${'PATCH'} | ${'/v1/me/notifications/some-notification-id'}
    ${'POST'}  | ${'/v1/me/notifications/mark-all-as-seen'}
    ${'POST'}  | ${'/v1/me/notifications/mark-all-as-read'}
  `(
    '$method $endpoint should return 403 when user is unauthorized',
    async ({ method, endpoint }: TestEndpointOptions) => {
      //Arrange
      const app = await setupApp({
        AppModule,
        SequelizeConfigService,
        user: createCurrentUser({}),
      })
      const server = request(app.getHttpServer())

      //Act
      const res = await getRequestMethod(server, method)(endpoint)

      //Assert
      expect(res.status).toEqual(403)

      app.cleanUp()
    },
  )
})

describe('MeNotificationsController - GET With Auth And Scope', () => {
  it.each`
    method   | endpoint
    ${'GET'} | ${'/v1/me/notifications/unread-count'}
    ${'GET'} | ${'/v1/me/notifications/unseen-count'}
    ${'GET'} | ${'/v1/me/notifications/categories'}
  `(
    '$method $endpoint should return 200 when user is authorized',
    async ({ method, endpoint }: TestEndpointOptions) => {
      //Arrange
      const app = await setupApp({
        AppModule,
        SequelizeConfigService,
        user: createCurrentUser({
          scope: [DocumentsScope.main],
        }),
      })
      const server = request(app.getHttpServer())

      //Act
      const res = await getRequestMethod(server, method)(endpoint)

      //Assert
      expect(res.status).toEqual(200)

      app.cleanUp()
    },
  )
})

describe('MeNotificationsController - PATCH With Auth And Scope', () => {
  it.each`
    method     | endpoint
    ${'PATCH'} | ${'/v1/me/notifications/some-notification-id'}
    ${'POST'}  | ${'/v1/me/notifications/mark-all-as-seen'}
    ${'POST'}  | ${'/v1/me/notifications/mark-all-as-read'}
  `(
    '$method $endpoint should return 204 when user is authorized',
    async ({ method, endpoint }: TestEndpointOptions) => {
      //Arrange
      const app = await setupApp({
        AppModule,
        SequelizeConfigService,
        user: createCurrentUser({
          scope: [DocumentsScope.main],
        }),
      })
      const server = request(app.getHttpServer())

      //Act
      const res = await getRequestMethod(server, method)(endpoint)

      //Assert
      expect(res.status).toEqual(204)

      app.cleanUp()
    },
  )
})

describe('MeNotificationsController - GET /v1/me/notifications/categories', () => {
  const user = createCurrentUser({
    nationalId: createNationalId('person'),
    scope: [DocumentsScope.main],
  })
  const senderId = createNationalId('company')
  const otherSenderId = createNationalId('company')

  let app: TestApp
  let server: request.SuperTest<request.Test>
  let userNotificationSenderModel: typeof UserNotificationSender

  beforeAll(async () => {
    app = await setupApp({
      AppModule,
      SequelizeConfigService,
      user,
      override: (builder) =>
        builder.overrideProvider(CmsService).useValue({
          fetchData: jest.fn().mockResolvedValue({
            hnippTemplateCollection: {
              items: [{ categoryIs: 'Heilbrigðismál', categoryEn: 'Health' }],
            },
          }),
        }),
    })
    server = request(app.getHttpServer())
    userNotificationSenderModel = app.get(getModelToken(UserNotificationSender))
  })

  beforeEach(async () => {
    await userNotificationSenderModel.destroy({ truncate: true })
  })

  afterAll(async () => {
    await app.cleanUp()
  })

  it("should return the user's own categories with labels, presenting uncategorized as almennt", async () => {
    await userNotificationSenderModel.bulkCreate([
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.HEALTH',
        category: 'heilbrigdismal',
        priorityType: 'Informative',
      },
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.GENERAL',
        category: null,
        priorityType: null,
      },
      {
        recipient: user.nationalId,
        senderId: otherSenderId,
        templateId: 'HNIPP.GENERAL',
        category: null,
        priorityType: null,
      },
      {
        recipient: createNationalId('person'),
        senderId,
        templateId: 'HNIPP.HEALTH',
        category: 'heilbrigdismal',
        priorityType: 'Informative',
      },
    ])

    const res = await server.get('/v1/me/notifications/categories')

    expect(res.status).toBe(200)
    expect(res.body.categories).toHaveLength(3)
    expect(res.body.categories).toEqual(
      expect.arrayContaining([
        {
          senderId,
          category: 'almennt',
          categoryLabel: { is: 'Almennt', en: 'General' },
        },
        {
          senderId,
          category: 'heilbrigdismal',
          categoryLabel: { is: 'Heilbrigðismál', en: 'Health' },
        },
        {
          senderId: otherSenderId,
          category: 'almennt',
          categoryLabel: { is: 'Almennt', en: 'General' },
        },
      ]),
    )
  })

  it('should return a category once when several templates share it', async () => {
    await userNotificationSenderModel.bulkCreate([
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.TAXES.ASSESSMENT',
        category: 'skattar',
        priorityType: 'Informative',
      },
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.TAXES.REFUND',
        category: 'skattar',
        priorityType: null,
      },
    ])

    const res = await server.get('/v1/me/notifications/categories')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      categories: [
        { senderId, category: 'skattar', categoryLabel: { is: 'skattar' } },
      ],
    })
  })

  it('should omit categories whose templates are all actionable, since those are never blocked', async () => {
    await userNotificationSenderModel.bulkCreate([
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.TAXES.PAYMENT_DUE',
        category: 'skattar',
        priorityType: 'Actionable',
      },
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.TAXES.SIGN',
        category: 'skattar',
        priorityType: 'Actionable',
      },
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.ACTION',
        category: null,
        priorityType: 'Actionable',
      },
      {
        recipient: user.nationalId,
        senderId: otherSenderId,
        templateId: 'HNIPP.TAXES.PAYMENT_DUE',
        category: 'skattar',
        priorityType: 'Important',
      },
    ])

    const res = await server.get('/v1/me/notifications/categories')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      categories: [
        {
          senderId: otherSenderId,
          category: 'skattar',
          categoryLabel: { is: 'skattar' },
        },
      ],
    })
  })

  it("should keep an uncategorized group separate from a category slugged 'null'", async () => {
    await userNotificationSenderModel.bulkCreate([
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.GENERAL',
        category: null,
        priorityType: 'Informative',
      },
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.NULL_CATEGORY',
        category: 'null',
        priorityType: 'Actionable',
      },
    ])

    const res = await server.get('/v1/me/notifications/categories')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      categories: [
        {
          senderId,
          category: 'almennt',
          categoryLabel: { is: 'Almennt', en: 'General' },
        },
      ],
    })
  })

  it("should drop an actionable uncategorized group but keep a category slugged 'null'", async () => {
    await userNotificationSenderModel.bulkCreate([
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.ACTION',
        category: null,
        priorityType: 'Actionable',
      },
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.NULL_CATEGORY',
        category: 'null',
        priorityType: 'Informative',
      },
    ])

    const res = await server.get('/v1/me/notifications/categories')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      categories: [
        { senderId, category: 'null', categoryLabel: { is: 'null' } },
      ],
    })
  })

  it('should return a category used by both actionable and non-actionable templates', async () => {
    await userNotificationSenderModel.bulkCreate([
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.TAXES.PAYMENT_DUE',
        category: 'skattar',
        priorityType: 'Actionable',
      },
      {
        recipient: user.nationalId,
        senderId,
        templateId: 'HNIPP.TAXES.ASSESSMENT',
        category: 'skattar',
        priorityType: 'Informative',
      },
    ])

    const res = await server.get('/v1/me/notifications/categories')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      categories: [
        { senderId, category: 'skattar', categoryLabel: { is: 'skattar' } },
      ],
    })
  })
})

describe('MeNotificationsController - GET /v1/me/notifications/actor-categories', () => {
  const delegate = createCurrentUser({
    nationalId: createNationalId('person'),
    scope: [DocumentsScope.main],
  })
  const principalNationalId = createNationalId('person')
  const senderId = createNationalId('company')

  let app: TestApp
  let server: request.SuperTest<request.Test>
  let notificationModel: typeof Notification
  let actorNotificationModel: typeof ActorNotification
  let userNotificationSenderModel: typeof UserNotificationSender

  beforeAll(async () => {
    app = await setupApp({
      AppModule,
      SequelizeConfigService,
      user: delegate,
      override: (builder) =>
        builder.overrideProvider(CmsService).useValue({
          fetchData: jest.fn().mockResolvedValue({
            hnippTemplateCollection: {
              items: [{ categoryIs: 'Heilbrigðismál', categoryEn: 'Health' }],
            },
          }),
        }),
    })
    server = request(app.getHttpServer())
    notificationModel = app.get(getModelToken(Notification))
    actorNotificationModel = app.get(getModelToken(ActorNotification))
    userNotificationSenderModel = app.get(getModelToken(UserNotificationSender))
  })

  afterAll(async () => {
    await app.cleanUp()
  })

  it('should only return categories the delegate received on behalf of the principal', async () => {
    await userNotificationSenderModel.bulkCreate([
      {
        recipient: principalNationalId,
        senderId,
        templateId: 'HNIPP.HEALTH',
        category: 'heilbrigdismal',
        priorityType: 'Informative',
      },
      {
        recipient: principalNationalId,
        senderId,
        templateId: 'HNIPP.TAXES',
        category: 'skattar',
        priorityType: 'Informative',
      },
    ])
    const [received, notReceived] = await notificationModel.bulkCreate(
      ['HNIPP.HEALTH', 'HNIPP.TAXES'].map((templateId) => ({
        messageId: randomUUID(),
        recipient: principalNationalId,
        senderId,
        templateId,
        scope: DocumentsScope.main,
        args: [],
        wasSent: true,
      })),
    )
    // Only the health notification was received by the delegate
    await actorNotificationModel.create({
      messageId: randomUUID(),
      userNotificationId: received.id,
      recipient: delegate.nationalId,
    })

    const res = await server
      .get('/v1/me/notifications/actor-categories')
      .set('X-Param-From-National-Id', principalNationalId)

    expect(notReceived.id).toBeDefined()
    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      categories: [
        {
          senderId,
          category: 'heilbrigdismal',
          categoryLabel: { is: 'Heilbrigðismál', en: 'Health' },
        },
      ],
    })
  })

  it('should return the received categories per principal in bulk', async () => {
    const otherPrincipalNationalId = createNationalId('person')
    await userNotificationSenderModel.create({
      recipient: otherPrincipalNationalId,
      senderId,
      templateId: 'HNIPP.TAXES',
      category: 'skattar',
      priorityType: 'Informative',
    })
    const notification = await notificationModel.create({
      messageId: randomUUID(),
      recipient: otherPrincipalNationalId,
      senderId,
      templateId: 'HNIPP.TAXES',
      scope: DocumentsScope.main,
      args: [],
      wasSent: true,
    })
    await actorNotificationModel.create({
      messageId: randomUUID(),
      userNotificationId: notification.id,
      recipient: delegate.nationalId,
    })

    const res = await server
      .post('/v1/me/notifications/actor-categories/bulk')
      .send({
        fromNationalIds: [principalNationalId, otherPrincipalNationalId],
      })

    // The CMS mock returns the health label for every request
    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      principals: [
        {
          fromNationalId: principalNationalId,
          categories: [
            expect.objectContaining({ senderId, category: 'heilbrigdismal' }),
          ],
        },
        {
          fromNationalId: otherPrincipalNationalId,
          categories: [
            expect.objectContaining({ senderId, category: 'skattar' }),
          ],
        },
      ],
    })
  })

  it('should omit categories the delegate only received actionable notifications in', async () => {
    const otherPrincipalNationalId = createNationalId('person')
    await userNotificationSenderModel.bulkCreate([
      {
        recipient: otherPrincipalNationalId,
        senderId,
        templateId: 'HNIPP.TAXES.PAYMENT_DUE',
        category: 'skattar',
        priorityType: 'Actionable',
      },
      {
        recipient: otherPrincipalNationalId,
        senderId,
        templateId: 'HNIPP.HEALTH',
        category: 'heilbrigdismal',
        priorityType: 'Informative',
      },
    ])
    const notifications = await notificationModel.bulkCreate(
      ['HNIPP.TAXES.PAYMENT_DUE', 'HNIPP.HEALTH'].map((templateId) => ({
        messageId: randomUUID(),
        recipient: otherPrincipalNationalId,
        senderId,
        templateId,
        scope: DocumentsScope.main,
        args: [],
        wasSent: true,
      })),
    )
    await actorNotificationModel.bulkCreate(
      notifications.map(({ id }) => ({
        messageId: randomUUID(),
        userNotificationId: id,
        recipient: delegate.nationalId,
      })),
    )

    const res = await server
      .get('/v1/me/notifications/actor-categories')
      .set('X-Param-From-National-Id', otherPrincipalNationalId)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      categories: [
        expect.objectContaining({ senderId, category: 'heilbrigdismal' }),
      ],
    })
  })

  it('should match notifications whose sender id was posted with a hyphen', async () => {
    const otherPrincipalNationalId = createNationalId('person')
    // The worker stores the sender id normalized
    await userNotificationSenderModel.create({
      recipient: otherPrincipalNationalId,
      senderId,
      templateId: 'HNIPP.HEALTH',
      category: 'heilbrigdismal',
      priorityType: 'Informative',
    })
    const notification = await notificationModel.create({
      messageId: randomUUID(),
      recipient: otherPrincipalNationalId,
      senderId: `${senderId.slice(0, 6)}-${senderId.slice(6)}`,
      templateId: 'HNIPP.HEALTH',
      scope: DocumentsScope.main,
      args: [],
      wasSent: true,
    })
    await actorNotificationModel.create({
      messageId: randomUUID(),
      userNotificationId: notification.id,
      recipient: delegate.nationalId,
    })

    const res = await server
      .get('/v1/me/notifications/actor-categories')
      .set('X-Param-From-National-Id', otherPrincipalNationalId)

    expect(res.status).toBe(200)
    expect(res.body.categories).toEqual([
      expect.objectContaining({ senderId, category: 'heilbrigdismal' }),
    ])
  })
})

describe('MeNotificationsController - actor categories in a delegated session', () => {
  let app: TestApp
  let server: request.SuperTest<request.Test>

  beforeAll(async () => {
    app = await setupApp({
      AppModule,
      SequelizeConfigService,
      user: createCurrentUser({
        nationalId: createNationalId('person'),
        scope: [DocumentsScope.main],
        delegationType: AuthDelegationType.ProcurationHolder,
      }),
    })
    server = request(app.getHttpServer())
  })

  afterAll(async () => {
    await app.cleanUp()
  })

  it('should return 403 for both actor categories endpoints', async () => {
    const fromNationalId = createNationalId('person')

    const [single, bulk] = await Promise.all([
      server
        .get('/v1/me/notifications/actor-categories')
        .set('X-Param-From-National-Id', fromNationalId),
      server
        .post('/v1/me/notifications/actor-categories/bulk')
        .send({ fromNationalIds: [fromNationalId] }),
    ])

    expect(single.status).toBe(403)
    expect(bulk.status).toBe(403)
  })
})
