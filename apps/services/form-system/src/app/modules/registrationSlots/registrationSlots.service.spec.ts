import { User } from '@island.is/auth-nest-tools'
import { FieldTypesEnum } from '@island.is/form-system/shared'
import { plainToInstance } from 'class-transformer'
import { validateSync } from 'class-validator'
import { RegistrationSlotsService } from './registrationSlots.service'
import { UpdateRegistrationSlotDto } from './models/dto/updateRegistrationSlot.dto'

describe('RegistrationSlotsService', () => {
  const user = ({ nationalId: 'owner', scope: [] } as unknown) as User

  const setup = (fieldType: string, organizationNationalId = 'owner') => {
    const registrationSlot = {
      id: 'slot-id',
      fieldId: 'field-id',
      instanceId: '',
      startDate: null,
      endDate: null,
      location: '',
      maxParticipants: null,
      maxParticipantsPerRegistration: 1,
      allowWaitingList: false,
      save: jest.fn().mockResolvedValue(undefined),
      destroy: jest.fn().mockResolvedValue(undefined),
    }
    const registrationSlotModel = {
      create: jest.fn(async (data) => ({ ...registrationSlot, ...data })),
      findByPk: jest.fn().mockResolvedValue(registrationSlot),
    }
    const service = Object.assign(
      Object.create(RegistrationSlotsService.prototype),
      {
        registrationSlotModel,
        fieldModel: {
          findByPk: jest.fn().mockResolvedValue({
            id: 'field-id',
            screenId: 'screen-id',
            fieldType,
          }),
        },
        screenModel: {
          findByPk: jest.fn().mockResolvedValue({ sectionId: 'section-id' }),
        },
        sectionModel: {
          findByPk: jest.fn().mockResolvedValue({ formId: 'form-id' }),
        },
        formModel: {
          findByPk: jest.fn().mockResolvedValue({ organizationNationalId }),
        },
      },
    ) as RegistrationSlotsService
    return { service, registrationSlot, registrationSlotModel }
  }

  it('creates registration slots only for registration fields', async () => {
    const { service, registrationSlotModel } = setup(
      FieldTypesEnum.REGISTRATION,
    )

    await expect(
      service.create(user, { fieldId: 'field-id' }),
    ).resolves.toMatchObject({ id: 'slot-id', fieldId: 'field-id' })
    expect(registrationSlotModel.create).toHaveBeenCalledWith({
      fieldId: 'field-id',
    })

    const { service: textboxService } = setup(FieldTypesEnum.TEXTBOX)
    await expect(
      textboxService.create(user, { fieldId: 'field-id' }),
    ).rejects.toThrow('does not support registration slots')
  })

  it('updates registration slots of forms owned by the user and rejects others', async () => {
    const { service, registrationSlot } = setup(FieldTypesEnum.REGISTRATION)
    const update = {
      instanceId: 'course-2027-01',
      startDate: '2027-01-15T13:00:00.000Z',
      endDate: '2027-01-15T16:00:00.000Z',
      location: 'Reykjavík',
      maxParticipants: 20,
      maxParticipantsPerRegistration: 1,
      allowWaitingList: true,
    }

    await service.update(user, registrationSlot.id, update)

    expect(registrationSlot).toMatchObject(update)
    expect(registrationSlot.save).toHaveBeenCalled()

    const {
      service: otherService,
      registrationSlot: otherRegistrationSlot,
    } = setup(FieldTypesEnum.REGISTRATION, 'someone-else')
    await expect(
      otherService.delete(user, otherRegistrationSlot.id),
    ).rejects.toThrow('does not have permission')
    expect(otherRegistrationSlot.destroy).not.toHaveBeenCalled()
  })

  it.each([
    [{ endDate: '2027-01-15T12:00:00.000Z' }, true],
    [{ endDate: '2027-01-15T13:00:00.000Z' }, false],
    [{ startDate: null, endDate: '2027-01-15T12:00:00.000Z' }, false],
  ])(
    'validates that %j does not end before it starts',
    async (update, rejects) => {
      const { service, registrationSlot } = setup(FieldTypesEnum.REGISTRATION)
      Object.assign(registrationSlot, { startDate: '2027-01-15T13:00:00.000Z' })

      const result = service.update(user, registrationSlot.id, update)

      if (rejects) {
        await expect(result).rejects.toThrow('cannot end before it starts')
        expect(registrationSlot.save).not.toHaveBeenCalled()
      } else {
        await expect(result).resolves.toBeUndefined()
        expect(registrationSlot.save).toHaveBeenCalled()
      }
    },
  )

  it.each([
    [{ maxParticipantsPerRegistration: 21 }, true],
    [{ maxParticipantsPerRegistration: 20 }, false],
    [{ maxParticipants: null, maxParticipantsPerRegistration: 21 }, false],
  ])(
    'validates that %j does not allow more per registration than in total',
    async (update, rejects) => {
      const { service, registrationSlot } = setup(FieldTypesEnum.REGISTRATION)
      Object.assign(registrationSlot, { maxParticipants: 20 })

      const result = service.update(user, registrationSlot.id, update)

      if (rejects) {
        await expect(result).rejects.toThrow(
          'cannot exceed maximum participants',
        )
        expect(registrationSlot.save).not.toHaveBeenCalled()
      } else {
        await expect(result).resolves.toBeUndefined()
        expect(registrationSlot.save).toHaveBeenCalled()
      }
    },
  )

  it.each([
    [{ maxParticipants: 0 }, 'maxParticipants'],
    [{ maxParticipantsPerRegistration: 0 }, 'maxParticipantsPerRegistration'],
    [
      { maxParticipantsPerRegistration: null },
      'maxParticipantsPerRegistration',
    ],
    [{ maxParticipants: 1.5 }, 'maxParticipants'],
    [{ startDate: 'not-a-date' }, 'startDate'],
    [{ endDate: 'not-a-date' }, 'endDate'],
    [{ allowWaitingList: 'yes' }, 'allowWaitingList'],
  ])('rejects invalid updates %j', (value, property) => {
    const errors = validateSync(
      plainToInstance(UpdateRegistrationSlotDto, value),
    )
    expect(errors.map((error) => error.property)).toContain(property)
  })

  it('accepts clearing the dates and the total participant limit', () => {
    expect(
      validateSync(
        plainToInstance(UpdateRegistrationSlotDto, {
          startDate: null,
          endDate: null,
          maxParticipants: null,
        }),
      ),
    ).toEqual([])
  })
})
