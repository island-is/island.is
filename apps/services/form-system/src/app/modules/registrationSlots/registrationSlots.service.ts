import { User } from '@island.is/auth-nest-tools'
import { AdminPortalScope } from '@island.is/auth/scopes'
import { FieldTypesEnum } from '@island.is/form-system/shared'
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { Field } from '../fields/models/field.model'
import { Form } from '../forms/models/form.model'
import { Screen } from '../screens/models/screen.model'
import { Section } from '../sections/models/section.model'
import { CreateRegistrationSlotDto } from './models/dto/createRegistrationSlot.dto'
import { RegistrationSlotDto } from './models/dto/registrationSlot.dto'
import { UpdateRegistrationSlotDto } from './models/dto/updateRegistrationSlot.dto'
import { RegistrationSlot } from './models/registrationSlot.model'

@Injectable()
export class RegistrationSlotsService {
  constructor(
    @InjectModel(RegistrationSlot)
    private readonly registrationSlotModel: typeof RegistrationSlot,
    @InjectModel(Field)
    private readonly fieldModel: typeof Field,
    @InjectModel(Screen)
    private readonly screenModel: typeof Screen,
    @InjectModel(Section)
    private readonly sectionModel: typeof Section,
    @InjectModel(Form)
    private readonly formModel: typeof Form,
    private readonly sequelize: Sequelize,
  ) {}

  async create(
    user: User,
    createRegistrationSlotDto: CreateRegistrationSlotDto,
  ): Promise<RegistrationSlotDto> {
    const { fieldId } = createRegistrationSlotDto
    const { formId } = await this.checkPermissions(user, fieldId)

    // Takes the same form lock as FieldsService.update so a concurrent field
    // type change cannot delete slots while a new one is being inserted.
    return this.sequelize.transaction(async (transaction) => {
      const form = await this.formModel.findByPk(formId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      })
      if (!form) {
        throw new NotFoundException(`Form with id '${formId}' not found`)
      }

      const field = await this.fieldModel.findByPk(fieldId, { transaction })
      if (!field) {
        throw new NotFoundException(`Field with id '${fieldId}' not found`)
      }
      if (field.fieldType !== FieldTypesEnum.REGISTRATION) {
        throw new BadRequestException(
          `Field with id '${field.id}' does not support registration slots`,
        )
      }

      const registrationSlot = await this.registrationSlotModel.create(
        { fieldId: field.id } as RegistrationSlot,
        { transaction },
      )

      return RegistrationSlotsService.toDto(registrationSlot)
    })
  }

  async update(
    user: User,
    id: string,
    updateRegistrationSlotDto: UpdateRegistrationSlotDto,
  ): Promise<void> {
    // Locks the slot so concurrent updates validate the participant limits
    // against each other's committed values instead of a stale read.
    await this.sequelize.transaction(async (transaction) => {
      const registrationSlot = await this.registrationSlotModel.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      })
      if (!registrationSlot) {
        throw new NotFoundException(
          `Registration slot with id '${id}' not found`,
        )
      }

      await this.checkPermissions(user, registrationSlot.fieldId, transaction)

      Object.assign(registrationSlot, updateRegistrationSlotDto)

      const { maxParticipants, maxParticipantsPerRegistration } =
        registrationSlot
      if (
        maxParticipants != null &&
        maxParticipantsPerRegistration > maxParticipants
      ) {
        throw new BadRequestException(
          'Maximum participants per registration cannot exceed maximum participants',
        )
      }

      await registrationSlot.save({ transaction })
    })
  }

  async delete(user: User, id: string): Promise<void> {
    const registrationSlot = await this.findById(id)

    await this.checkPermissions(user, registrationSlot.fieldId)

    await registrationSlot.destroy()
  }

  static toDto(registrationSlot: RegistrationSlot): RegistrationSlotDto {
    return {
      id: registrationSlot.id,
      fieldId: registrationSlot.fieldId,
      instanceId: registrationSlot.instanceId,
      startDate: registrationSlot.startDate ?? null,
      endDate: registrationSlot.endDate ?? null,
      location: registrationSlot.location,
      maxParticipants: registrationSlot.maxParticipants ?? null,
      maxParticipantsPerRegistration:
        registrationSlot.maxParticipantsPerRegistration,
      allowWaitingList: registrationSlot.allowWaitingList,
    }
  }

  private async findById(id: string): Promise<RegistrationSlot> {
    const registrationSlot = await this.registrationSlotModel.findByPk(id)

    if (!registrationSlot) {
      throw new NotFoundException(`Registration slot with id '${id}' not found`)
    }

    return registrationSlot
  }

  private async checkPermissions(
    user: User,
    fieldId: string,
    transaction?: Transaction,
  ): Promise<{ field: Field; formId: string }> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const field = await this.fieldModel.findByPk(fieldId, { transaction })
    if (!field) {
      throw new NotFoundException(`Field with id '${fieldId}' not found`)
    }
    const screen = await this.screenModel.findByPk(field.screenId, {
      transaction,
    })
    if (!screen) {
      throw new NotFoundException(
        `Screen with id '${field.screenId}' not found`,
      )
    }
    const section = await this.sectionModel.findByPk(screen.sectionId, {
      transaction,
    })
    if (!section) {
      throw new NotFoundException(
        `Section with id '${screen.sectionId}' not found`,
      )
    }
    const form = await this.formModel.findByPk(section.formId, {
      transaction,
    })
    if (!form) {
      throw new NotFoundException(`Form with id '${section.formId}' not found`)
    }

    if (user.nationalId !== form.organizationNationalId && !isAdmin) {
      throw new UnauthorizedException(
        `User does not have permission to manage registration slots of field with id '${fieldId}'`,
      )
    }

    return { field, formId: form.id }
  }
}
