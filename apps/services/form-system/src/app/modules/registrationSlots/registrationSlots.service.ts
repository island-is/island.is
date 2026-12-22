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
  ) {}

  async create(
    user: User,
    createRegistrationSlotDto: CreateRegistrationSlotDto,
  ): Promise<RegistrationSlotDto> {
    const field = await this.checkPermissions(
      user,
      createRegistrationSlotDto.fieldId,
    )

    if (field.fieldType !== FieldTypesEnum.REGISTRATION) {
      throw new BadRequestException(
        `Field with id '${field.id}' does not support registration slots`,
      )
    }

    const registrationSlot = await this.registrationSlotModel.create({
      fieldId: field.id,
    } as RegistrationSlot)

    return RegistrationSlotsService.toDto(registrationSlot)
  }

  async update(
    user: User,
    id: string,
    updateRegistrationSlotDto: UpdateRegistrationSlotDto,
  ): Promise<void> {
    const registrationSlot = await this.findById(id)

    await this.checkPermissions(user, registrationSlot.fieldId)

    Object.assign(registrationSlot, updateRegistrationSlotDto)

    const {
      startDate,
      endDate,
      maxParticipants,
      maxParticipantsPerRegistration,
    } = registrationSlot
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      throw new BadRequestException(
        'Registration slot cannot end before it starts',
      )
    }
    if (
      maxParticipants != null &&
      maxParticipantsPerRegistration > maxParticipants
    ) {
      throw new BadRequestException(
        'Maximum participants per registration cannot exceed maximum participants',
      )
    }

    await registrationSlot.save()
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

  private async checkPermissions(user: User, fieldId: string): Promise<Field> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const field = await this.fieldModel.findByPk(fieldId)
    if (!field) {
      throw new NotFoundException(`Field with id '${fieldId}' not found`)
    }
    const screen = await this.screenModel.findByPk(field.screenId)
    if (!screen) {
      throw new NotFoundException(
        `Screen with id '${field.screenId}' not found`,
      )
    }
    const section = await this.sectionModel.findByPk(screen.sectionId)
    if (!section) {
      throw new NotFoundException(
        `Section with id '${screen.sectionId}' not found`,
      )
    }
    const form = await this.formModel.findByPk(section.formId)
    if (!form) {
      throw new NotFoundException(`Form with id '${section.formId}' not found`)
    }

    if (user.nationalId !== form.organizationNationalId && !isAdmin) {
      throw new UnauthorizedException(
        `User does not have permission to manage registration slots of field with id '${fieldId}'`,
      )
    }

    return field
  }
}
