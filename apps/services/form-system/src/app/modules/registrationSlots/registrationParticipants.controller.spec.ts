import { IdsUserGuard } from '@island.is/auth-nest-tools'
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { RegistrationParticipantsController } from './registrationParticipants.controller'
import { RegistrationParticipantsService } from './registrationParticipants.service'

describe('RegistrationParticipantsController routes', () => {
  let app: INestApplication
  const service = {
    getStatus: jest.fn().mockResolvedValue({}),
    setParticipants: jest.fn().mockResolvedValue({}),
    updateParticipant: jest.fn().mockResolvedValue({}),
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [RegistrationParticipantsController],
      providers: [
        { provide: RegistrationParticipantsService, useValue: service },
      ],
    })
      .overrideGuard(IdsUserGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = { nationalId: 'user' }
          return true
        },
      })
      .compile()
    app = moduleRef.createNestApplication()
    app.useGlobalPipes(new ValidationPipe({ transform: true }))
    await app.init()
  })

  afterAll(() => app.close())

  beforeEach(() => jest.clearAllMocks())

  it('routes participant updates to updateParticipant', async () => {
    await request(app.getHttpServer())
      .put('/registrationParticipants/participant/participant-id')
      .send({ nationalId: '0101300180', name: 'Þátttakandi 1 (mock)' })
      .expect(200)

    expect(service.updateParticipant).toHaveBeenCalledWith(
      { nationalId: 'user' },
      'participant-id',
      { nationalId: '0101300180', name: 'Þátttakandi 1 (mock)' },
    )
    expect(service.setParticipants).not.toHaveBeenCalled()
  })

  it('rejects a null participant name but allows clearing the national id', async () => {
    await request(app.getHttpServer())
      .put('/registrationParticipants/participant/participant-id')
      .send({ name: null })
      .expect(400)

    await request(app.getHttpServer())
      .put('/registrationParticipants/participant/participant-id')
      .send({ nationalId: null, contactInfo: null })
      .expect(200)

    expect(service.updateParticipant).toHaveBeenCalledTimes(1)
  })

  it('routes slot selection to setParticipants', async () => {
    const dto = {
      registrationSlotId: '7f1d6c62-2a7a-4f55-9b1a-2b1c5a0e9d11',
      participantCount: 2,
    }
    await request(app.getHttpServer())
      .put('/registrationParticipants/application/app-id/field/field-id')
      .send(dto)
      .expect(200)

    expect(service.setParticipants).toHaveBeenCalledWith(
      { nationalId: 'user' },
      'app-id',
      'field-id',
      dto,
    )
  })
})
