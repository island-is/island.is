import request from 'supertest'
import { INestApplication } from '@nestjs/common'
import { getModelToken } from '@nestjs/sequelize'

import { Application } from '@island.is/application/api/core'
import { sharedModuleConfig } from '@island.is/application/template-api-modules'
import { ApplicationTypes } from '@island.is/application/types'
import { IdsUserGuard, MockAuthGuard } from '@island.is/auth-nest-tools'
import { ApplicationScope } from '@island.is/auth/scopes'
import { ContentfulRepository } from '@island.is/cms'
import { EmailService } from '@island.is/email-service'
import { FeatureFlagService } from '@island.is/nest/feature-flags'
import { ProblemType } from '@island.is/shared/problem'

import { setup } from '../../../../test/setup'
import { AppModule } from '../../app.module'
import {
  ApplicationActionService,
  transitionWait,
} from './application-action.service'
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

const completedTransition = async (application: Application) => ({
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
  transitionWait.timeoutMs = 2000
  transitionWait.pollMs = 50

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
    changeStateSpy.mockImplementation(async (application: Application) => {
      await new Promise((resolve) => setTimeout(resolve, 500))
      return completedTransition(application)
    })

    const responses = await Promise.all([submit(id), submit(id)])

    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 409,
    ])
    expect(changeStateSpy).toHaveBeenCalledTimes(1)
    const refused = responses.find((response) => response.status === 409)
    expect(refused?.body.type).toBe(ProblemType.TRANSITION_IN_PROGRESS)
  })

  it('returns the result of the run that moved the state', async () => {
    const id = await createApplication()
    const model = app.get(getModelToken(Application))
    changeStateSpy.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
      await model.update({ state: 'draft' }, { where: { id } })
      return {
        hasChanged: true,
        hasError: false,
        application: await model.findByPk(id),
      }
    })

    const responses = await Promise.all([submit(id), submit(id)])

    expect(responses.map((response) => response.status)).toEqual([200, 200])
    expect(responses.map((response) => response.body.state)).toEqual([
      'draft',
      'draft',
    ])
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

    await claimStartedAgo(60 * 1000)
    const refused = await submit(id).expect(409)
    expect(refused.body.type).toBe(ProblemType.TRANSITION_IN_PROGRESS)
    expect(changeStateSpy).not.toHaveBeenCalled()

    await claimStartedAgo(10 * 60 * 1000)
    await submit(id).expect(200)
    expect(changeStateSpy).toHaveBeenCalledTimes(1)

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
