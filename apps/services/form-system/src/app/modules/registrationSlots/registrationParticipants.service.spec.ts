import { User } from '@island.is/auth-nest-tools'
import {
  ApplicationStatus,
  FieldTypesEnum,
  RegistrationParticipantStatus,
} from '@island.is/form-system/shared'
import { ConflictException } from '@nestjs/common'
import { Op, Transaction } from 'sequelize'
import { ApplicationDto } from '../applications/models/dto/application.dto'
import { RegistrationParticipantsService } from './registrationParticipants.service'

type Row = {
  id: string
  applicationId: string
  instanceId: string
  nationalId?: string | null
  name: string
  status: string
  position?: number | null
  reservedAt: Date
  created: Date
  save: jest.Mock
}

const matches = (row: Record<string, unknown>, where: object): boolean => {
  const or = (where as Record<symbol, object[] | undefined>)[Op.or]
  if (or && !or.some((alternative) => matches(row, alternative))) return false
  return Object.entries(where).every(([key, condition]) => {
    const value = row[key]
    if (condition === null || typeof condition !== 'object') {
      return value === condition
    }
    if (condition instanceof Date) return value === condition
    const ops = condition as Record<symbol, unknown>
    // A subquery (the draft applications) matches, every fake application is a draft
    if (
      Op.in in ops &&
      Array.isArray(ops[Op.in]) &&
      !(ops[Op.in] as unknown[]).includes(value)
    )
      return false
    if (Op.ne in ops && value === ops[Op.ne]) return false
    if (Op.lt in ops && !((value as Date) < (ops[Op.lt] as Date))) return false
    return true
  })
}

const createParticipantModel = (rows: Row[]) => {
  let nextId = rows.length
  const select = (options: { where: object }) =>
    rows.filter((row) => matches(row, options.where))
  return {
    rows,
    count: jest.fn(async (options) => select(options).length),
    findAll: jest.fn(async (options) =>
      select(options).sort((a, b) => a.created.getTime() - b.created.getTime()),
    ),
    destroy: jest.fn(async (options) => {
      const removed = select(options)
      removed.forEach((row) => rows.splice(rows.indexOf(row), 1))
    }),
    update: jest.fn(async (values, options) =>
      select(options).forEach((row) => Object.assign(row, values)),
    ),
    max: jest.fn(async (column: keyof Row, options) =>
      Math.max(0, ...select(options).map((row) => Number(row[column] ?? 0))),
    ),
    bulkCreate: jest.fn(async (values: Partial<Row>[]) =>
      values.forEach((value) =>
        rows.push(
          participant({ id: `new-${nextId++}`, created: new Date(), ...value }),
        ),
      ),
    ),
  }
}

const minutesAgo = (minutes: number) =>
  new Date(Date.now() - minutes * 60 * 1000)

const participant = (values: Partial<Row>): Row => ({
  id: 'id',
  applicationId: 'other-app',
  instanceId: 'instance-1',
  nationalId: null,
  name: '',
  status: RegistrationParticipantStatus.RESERVED,
  reservedAt: new Date(),
  created: new Date(),
  save: jest.fn(),
  ...values,
})

const slot = (values: Record<string, unknown> = {}) => ({
  id: 'slot-id',
  fieldId: 'field-id',
  instanceId: 'instance-1',
  location: '',
  startDate: null,
  endDate: null,
  maxParticipants: 5,
  maxParticipantsPerRegistration: 4,
  allowWaitingList: false,
  created: new Date(),
  ...values,
})

describe('RegistrationParticipantsService', () => {
  const user = { nationalId: 'applicant', scope: [] } as unknown as User
  const transaction = { LOCK: { UPDATE: 'UPDATE' } } as unknown as Transaction

  const setup = (
    slots: ReturnType<typeof slot>[],
    rows: Row[],
    application: Record<string, unknown> = {},
  ) => {
    const participantModel = createParticipantModel(rows)
    const service = Object.assign(
      Object.create(RegistrationParticipantsService.prototype),
      {
        participantModel,
        registrationSlotModel: { findAll: jest.fn().mockResolvedValue(slots) },
        applicationModel: {
          findByPk: jest.fn().mockResolvedValue({
            id: 'app-id',
            nationalId: 'applicant',
            actorNationalId: 'applicant',
            formId: 'form-id',
            status: ApplicationStatus.DRAFT,
            ...application,
          }),
        },
        formModel: {
          findByPk: jest
            .fn()
            .mockResolvedValue({ id: 'form-id', delegations: [] }),
        },
        fieldModel: {
          findByPk: jest.fn().mockResolvedValue({
            id: 'field-id',
            screenId: 'screen-id',
            fieldType: FieldTypesEnum.REGISTRATION,
          }),
        },
        screenModel: {
          findByPk: jest.fn().mockResolvedValue({ sectionId: 'section-id' }),
        },
        sectionModel: {
          findByPk: jest.fn().mockResolvedValue({ formId: 'form-id' }),
        },
        sequelize: {
          transaction: jest.fn((callback) => callback(transaction)),
          query: jest.fn(),
          literal: (sql: string) => sql,
        },
      },
    ) as RegistrationParticipantsService
    return { service, participantModel }
  }

  it('expires old reservations and counts only seat holding rows', async () => {
    const { service, participantModel } = setup(
      [
        slot(),
        slot({
          id: 'waiting-slot',
          instanceId: 'instance-2',
          allowWaitingList: true,
        }),
      ],
      [
        participant({ id: 'r1' }),
        participant({
          id: 'r2',
          status: RegistrationParticipantStatus.REGISTERED,
        }),
        participant({
          id: 'w',
          status: RegistrationParticipantStatus.WAITING_LIST,
        }),
        participant({ id: 'old', reservedAt: minutesAgo(16) }),
        participant({ id: 'own', applicationId: 'app-id' }),
      ],
    )

    const status = await service.getStatus(user, 'app-id', 'field-id')

    expect(participantModel.rows.find(({ id }) => id === 'old')?.status).toBe(
      RegistrationParticipantStatus.CANCELLED,
    )
    expect(status.slots.find(({ id }) => id === 'slot-id')).toMatchObject({
      availableSeats: 2,
      maxSelectable: 3,
    })
    expect(status.slots.find(({ id }) => id === 'waiting-slot')).toMatchObject({
      availableSeats: 5,
      maxSelectable: 4,
    })
    expect(status.selectedSlotId).toBe('slot-id')
    expect(status.participants.map(({ id }) => id)).toEqual(['own'])
  })

  it('fills registration values from the participants of the application', async () => {
    const { service } = setup(
      [slot()],
      [
        participant({
          id: 'first',
          applicationId: 'app-id',
          nationalId: 'kt-1',
          name: 'Anna',
          status: RegistrationParticipantStatus.REGISTERED,
        }),
        participant({
          id: 'second',
          applicationId: 'app-id',
          name: 'Bjarni',
          reservedAt: minutesAgo(16),
        }),
        participant({ id: 'other', name: 'Other application' }),
      ],
    )
    const values = [
      { id: 'v1', json: { participantId: 'first' } },
      { id: 'v2', json: { participantId: 'second' } },
      { id: 'v3', json: { participantId: 'other' } },
    ]
    const application = {
      id: 'app-id',
      sections: [
        {
          screens: [
            {
              fields: [{ fieldType: FieldTypesEnum.REGISTRATION, values }],
            },
          ],
        },
      ],
    } as unknown as ApplicationDto

    await service.applyParticipants(
      application,
      undefined,
      new Map([['second', RegistrationParticipantStatus.WAITING_LIST]]),
    )

    expect(values.map(({ json }) => json)).toEqual([
      {
        participantId: 'first',
        name: 'Anna',
        nationalId: 'kt-1',
        status: RegistrationParticipantStatus.REGISTERED,
        email: undefined,
        phoneNumber: undefined,
      },
      {
        participantId: 'second',
        name: 'Bjarni',
        nationalId: undefined,
        status: RegistrationParticipantStatus.WAITING_LIST,
        email: undefined,
        phoneNumber: undefined,
      },
      { participantId: 'other' },
    ])
  })

  it('shows a reservation that has run out as cancelled', async () => {
    const { service } = setup(
      [slot()],
      [
        participant({
          id: 'expired',
          applicationId: 'app-id',
          reservedAt: minutesAgo(16),
        }),
      ],
    )
    const values = [{ id: 'v1', json: { participantId: 'expired' } }]

    await service.applyParticipants({
      id: 'app-id',
      sections: [
        {
          screens: [
            {
              fields: [{ fieldType: FieldTypesEnum.REGISTRATION, values }],
            },
          ],
        },
      ],
    } as unknown as ApplicationDto)

    expect(values[0].json).toMatchObject({
      status: RegistrationParticipantStatus.CANCELLED,
    })
  })

  it.each([
    { envName: 'dev', isTest: true, mocked: true },
    { envName: 'prod', isTest: true, mocked: false },
    { envName: 'dev', isTest: false, mocked: false },
  ])(
    'fills new participants with mock data: $mocked (env=$envName, isTest=$isTest)',
    async ({ envName, isTest, mocked }) => {
      const previous = process.env.name
      process.env.name = envName
      try {
        const { service } = setup([slot()], [], { isTest })

        const status = await service.setParticipants(
          user,
          'app-id',
          'field-id',
          { registrationSlotId: 'slot-id', participantCount: 2 },
        )

        for (const { nationalId, name } of status.participants) {
          if (mocked) {
            expect(nationalId).toMatch(/^\d{10}$/)
            expect(name).toMatch(/\(mock\)$/)
          } else {
            expect(nationalId).toBeNull()
          }
        }
        expect(status.participants).toHaveLength(2)
      } finally {
        process.env.name = previous
      }
    },
  )

  it('refuses to submit an expired reservation instead of renewing it', async () => {
    const { service, participantModel } = setup(
      [slot()],
      [
        participant({
          id: 'own',
          applicationId: 'app-id',
          nationalId: 'kt-1',
          reservedAt: minutesAgo(16),
        }),
      ],
    )

    const plan = await service.prepareSubmit(
      'app-id',
      [{ id: 'field-id', isRequired: true, isVisible: true }],
      transaction,
    )

    expect(plan.validationError?.title?.en).toBe(
      'Time to confirm the booking has passed',
    )
    expect(participantModel.rows[0].status).toBe(
      RegistrationParticipantStatus.CANCELLED,
    )
  })

  it('marks the participants that will be put on the waiting list', async () => {
    const { service } = setup(
      [slot({ maxParticipants: 3, allowWaitingList: true })],
      [
        participant({ id: 'earlier', reservedAt: minutesAgo(5) }),
        ...[1, 2, 3].map((index) =>
          participant({
            id: `own-${index}`,
            applicationId: 'app-id',
            reservedAt: minutesAgo(1),
            created: new Date(index),
          }),
        ),
      ],
    )

    const status = await service.setParticipants(user, 'app-id', 'field-id', {
      registrationSlotId: 'slot-id',
      participantCount: 3,
    })

    expect(status.participants.map(({ id, status }) => [id, status])).toEqual([
      ['own-1', RegistrationParticipantStatus.RESERVED],
      ['own-2', RegistrationParticipantStatus.RESERVED],
      ['own-3', RegistrationParticipantStatus.WAITING_LIST],
    ])
  })

  it('expires waiting list places of a draft like reservations', async () => {
    const { service } = setup(
      [slot({ allowWaitingList: true })],
      [
        participant({
          id: 'waiting',
          applicationId: 'app-id',
          status: RegistrationParticipantStatus.WAITING_LIST,
          reservedAt: minutesAgo(16),
        }),
      ],
    )

    const status = await service.getStatus(user, 'app-id', 'field-id')

    expect(status.participants[0].status).toBe(
      RegistrationParticipantStatus.CANCELLED,
    )
    expect(status.reservationExpired).toBe(true)
  })

  it('does not offer slots without an instance id', async () => {
    const { service } = setup(
      [slot(), slot({ id: 'no-instance', instanceId: ' ' })],
      [],
    )

    const status = await service.getStatus(user, 'app-id', 'field-id')

    expect(status.slots.map(({ id }) => id)).toEqual(['slot-id'])
  })

  it('rejects more participants than free seats unless the slot has a waiting list', async () => {
    const taken = [1, 2, 3, 4].map((index) => participant({ id: `t${index}` }))
    const { service } = setup([slot()], [...taken])

    await expect(
      service.setParticipants(user, 'app-id', 'field-id', {
        registrationSlotId: 'slot-id',
        participantCount: 2,
      }),
    ).rejects.toThrow(ConflictException)

    const withWaitingList = setup(
      [slot({ allowWaitingList: true })],
      [...taken],
    )
    const status = await withWaitingList.service.setParticipants(
      user,
      'app-id',
      'field-id',
      { registrationSlotId: 'slot-id', participantCount: 2 },
    )
    expect(status.participants).toHaveLength(2)
  })

  it('registers the participants that fit and puts the rest on the waiting list', async () => {
    const { service, participantModel } = setup(
      [slot({ maxParticipants: 3, allowWaitingList: true })],
      [
        participant({
          id: 'registered',
          status: RegistrationParticipantStatus.REGISTERED,
        }),
        participant({ id: 'earlier', reservedAt: minutesAgo(5) }),
        participant({
          id: 'waiting',
          status: RegistrationParticipantStatus.WAITING_LIST,
          position: 1,
        }),
        ...[1, 2, 3].map((index) =>
          participant({
            id: `own-${index}`,
            applicationId: 'app-id',
            nationalId: `kt-${index}`,
            reservedAt: minutesAgo(1),
            created: new Date(index),
          }),
        ),
      ],
    )

    const plan = await service.prepareSubmit(
      'app-id',
      [{ id: 'field-id', isRequired: true, isVisible: true }],
      transaction,
    )
    expect(plan.validationError).toBeUndefined()
    await plan.finalize()

    const own = participantModel.rows.filter(
      ({ applicationId }) => applicationId === 'app-id',
    )
    expect(
      own.map(({ status, position }) => [status, position ?? null]),
    ).toEqual([
      [RegistrationParticipantStatus.REGISTERED, null],
      [RegistrationParticipantStatus.WAITING_LIST, 2],
      [RegistrationParticipantStatus.WAITING_LIST, 3],
    ])
  })
})
