import { AuthMiddleware, User } from '@island.is/auth-nest-tools'
import { RegistrationSlotsApi } from '@island.is/clients/form-system'
import { Injectable } from '@nestjs/common'
import {
  CreateRegistrationSlotInput,
  DeleteRegistrationSlotInput,
  UpdateRegistrationSlotInput,
} from '../../dto/registrationSlot.input'
import { RegistrationSlot } from '../../models/registrationSlot.model'

@Injectable()
export class RegistrationSlotsService {
  constructor(private registrationSlotsApi: RegistrationSlotsApi) {}

  private registrationSlotsApiWithAuth(auth: User) {
    return this.registrationSlotsApi.withMiddleware(new AuthMiddleware(auth))
  }

  async createRegistrationSlot(
    auth: User,
    input: CreateRegistrationSlotInput,
  ): Promise<RegistrationSlot> {
    return this.registrationSlotsApiWithAuth(
      auth,
    ).registrationSlotsControllerCreate({
      createRegistrationSlotDto: {
        fieldId: input.createRegistrationSlotDto.fieldId,
      },
    })
  }

  async updateRegistrationSlot(
    auth: User,
    input: UpdateRegistrationSlotInput,
  ): Promise<void> {
    await this.registrationSlotsApiWithAuth(
      auth,
    ).registrationSlotsControllerUpdate({
      id: input.id,
      updateRegistrationSlotDto: input.updateRegistrationSlotDto,
    })
  }

  async deleteRegistrationSlot(
    auth: User,
    input: DeleteRegistrationSlotInput,
  ): Promise<void> {
    await this.registrationSlotsApiWithAuth(
      auth,
    ).registrationSlotsControllerDelete({ id: input.id })
  }
}
