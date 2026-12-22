import request from 'supertest'
import { INestApplication } from '@nestjs/common'
import { getModelToken } from '@nestjs/sequelize'

import { Application } from '@island.is/application/api/core'
import { sharedModuleConfig } from '@island.is/application/template-api-modules'
import {
  ApplicationTypes,
  ApplicationWithAttachments,
} from '@island.is/application/types'
import { IdsUserGuard, MockAuthGuard } from '@island.is/auth-nest-tools'
import { ApplicationScope } from '@island.is/auth/scopes'
import { ContentfulRepository } from '@island.is/cms'
import { EmailService } from '@island.is/email-service'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { FeatureFlagService } from '@island.is/nest/feature-flags'
import { ProblemType } from '@island.is/shared/problem'

import { setup } from '../../../../test/setup'
import { AppModule } from '../../app.module'
import { ApplicationActionService } from './application-action.service'
import {
  RETRY_MARGIN_MS,
  TRANSITION_CLAIM_TTL_MS as ttlMs,
} from './transition-claim.service'
import { MockFeatureFlagService } from './e2e/mockFeatureFlagService'

let app: INestApplication
let server: request.SuperTest<request.Test>

const sendMail = () => ({
  messageId: 'some id',
})

class MockEmailService {
  getTransport() {
    return { sendMail }
  }

  sendEmail() {
    return sendMail()
  }
}

class MockContentfulRepository {
  async getLocalizedEntries() {
    return {
      items: [
        {
          fields: [
            {
              fields: {
                strings: {
                  en: {},
                  'is-IS': {},
                },
              },
            },
          ],
        },
      ],
    }
  }
}

const mockConfig = {
  clientLocationOrigin: 'http://localhost:4242',
  baseApiUrl: 'http://localhost:4444',
  attachmentBucket: 'attachmentBucket',
  templateApi: {
    clientLocationOrigin: 'http://localhost:4242/umsoknir',
    email: {
      sender: 'Devland.is',
      address: 'development@island.is',
    },
    jwtSecret: 'supersecret',
    xRoadBasePathWithEnv: '',
    baseApiUrl: 'http://localhost:4444',
    presignBucket: '',
    attachmentBucket: 'island-is-dev-storage-application-system',
    generalPetition: {
      endorsementApiBasePath: 'http://localhost:4246',
    },
    userProfile: {
      serviceBasePath: 'http://localhost:3366',
    },
  },
}

const mockAuthGuard = new MockAuthGuard({
  nationalId: '1234564321',
  scope: [ApplicationScope.read, ApplicationScope.write],
})

const completedTransition = async (
  application: ApplicationWithAttachments,
) => ({
  hasChanged: false,
  hasError: false,
  application,
})

const createApplication = async () => {
  const response = await server
    .post('/applications')
    .send({ typeId: ApplicationTypes.EXAMPLE_COMMON_ACTIONS })
    .expect(201)

  return response.body.id as string
}

const submit = (id: string) =>
  server.put(`/applications/${id}/submit`).send({ event: 'SUBMIT' })

beforeAll(async () => {
  app = await setup(AppModule, {
    override: (builder) =>
      builder
        .overrideProvider(ContentfulRepository)
        .useClass(MockContentfulRepository)
        .overrideProvider(FeatureFlagService)
        .useClass(MockFeatureFlagService)
        .overrideProvider(EmailService)
        .useClass(MockEmailService)
        .overrideProvider(sharedModuleConfig.KEY)
        .useValue(mockConfig)
        .overrideGuard(IdsUserGuard)
        .useValue(mockAuthGuard),
  })

  server = request(app.getHttpServer())
})

const expectRetryWithin = (retryWithinMs: unknown, claimAgeMs: number) => {
  const expected = ttlMs - claimAgeMs - RETRY_MARGIN_MS
  expect(retryWithinMs).toBeLessThanOrEqual(expected)
  expect(retryWithinMs).toBeGreaterThan(expected - 5000)
}

describe('Transition claim', () => {
  let changeStateSpy: jest.SpyInstance

  beforeEach(() => {
    changeStateSpy = jest
      .spyOn(ApplicationActionService.prototype, 'changeState')
      .mockImplementation(completedTransition)
  })

  afterEach(() => {
    changeStateSpy.mockRestore()
  })

  it('refuses a second submit while a transition is running', async () => {
    const id = await createApplication()
    let markStarted!: () => void
    const started = new Promise<void>((resolve) => (markStarted = resolve))
    let finish!: () => void
    const finished = new Promise<void>((resolve) => (finish = resolve))
    changeStateSpy.mockImplementation(
      async (application: ApplicationWithAttachments) => {
        markStarted()
        await finished
        return completedTransition(application)
      },
    )

    const first = submit(id).then((response) => response)
    await started

    const refused = await submit(id).expect(409)
    expect(refused.body.type).toBe(ProblemType.TRANSITION_IN_PROGRESS)
    expectRetryWithin(refused.body.retryWithinMs, 0)

    finish()
    expect((await first).status).toBe(200)
    expect(changeStateSpy).toHaveBeenCalledTimes(1)
  })

  it('takes over a claim older than the ttl and releases its own', async () => {
    const id = await createApplication()
    const model = app.get(getModelToken(Application))
    const claimStartedAgo = (ageMs: number) =>
      model.update(
        { transitionStartedAt: new Date(Date.now() - ageMs) },
        { where: { id }, silent: true },
      )

    await claimStartedAgo(ttlMs / 2)
    const refused = await submit(id).expect(409)
    expect(refused.body.type).toBe(ProblemType.TRANSITION_IN_PROGRESS)
    expectRetryWithin(refused.body.retryWithinMs, ttlMs / 2)
    expect(changeStateSpy).not.toHaveBeenCalled()

    const warn = jest.spyOn(app.get(LOGGER_PROVIDER), 'warn')
    await claimStartedAgo(ttlMs * 2)
    await submit(id).expect(200)
    expect(changeStateSpy).toHaveBeenCalledTimes(1)
    const takeover = warn.mock.calls.find(
      ([message]) => message === 'Transition claim taken over',
    ) as [string, { claimAgeMs: number }] | undefined
    expect(takeover?.[1].claimAgeMs).toBeGreaterThanOrEqual(ttlMs * 2)
    warn.mockRestore()

    const stored = await model.findByPk(id)
    expect(stored?.transitionStartedAt).toBeNull()
  })

  it('releases the claim when the transition throws', async () => {
    const id = await createApplication()
    changeStateSpy.mockRejectedValueOnce(new Error('transition failed'))

    await submit(id).expect(500)

    const model = app.get(getModelToken(Application))
    const stored = await model.findByPk(id)
    expect(stored?.transitionStartedAt).toBeNull()

    await submit(id).expect(200)
    expect(changeStateSpy).toHaveBeenCalledTimes(2)
  })
})
