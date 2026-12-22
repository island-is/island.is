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
      time: null,
      location: '',
      maxParticipants: null,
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
      time: '2027-01-15T13:00:00.000Z',
      location: 'Reykjavík',
      maxParticipants: 20,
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
    [{ maxParticipants: 0 }, 'maxParticipants'],
    [{ maxParticipants: 1.5 }, 'maxParticipants'],
    [{ time: 'not-a-date' }, 'time'],
    [{ allowWaitingList: 'yes' }, 'allowWaitingList'],
  ])('rejects invalid updates %j', (value, property) => {
    const errors = validateSync(
      plainToInstance(UpdateRegistrationSlotDto, value),
    )
    expect(errors.map((error) => error.property)).toContain(property)
  })

  it('accepts clearing the time and participant limit', () => {
    expect(
      validateSync(
        plainToInstance(UpdateRegistrationSlotDto, {
          time: null,
          maxParticipants: null,
        }),
      ),
    ).toEqual([])
  })
})
