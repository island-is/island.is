import { AuthMiddleware, User } from '@island.is/auth-nest-tools'
import { RegistrationParticipantsApi } from '@island.is/clients/form-system'
import { Injectable } from '@nestjs/common'
import {
  GetRegistrationStatusInput,
  SetRegistrationParticipantsInput,
  UpdateRegistrationParticipantInput,
} from '../../dto/registrationParticipant.input'
import {
  RegistrationParticipant,
  RegistrationStatus,
} from '../../models/registrationParticipant.model'

@Injectable()
export class RegistrationParticipantsService {
  constructor(
    private registrationParticipantsApi: RegistrationParticipantsApi,
  ) {}

  private apiWithAuth(auth: User) {
    return this.registrationParticipantsApi.withMiddleware(
      new AuthMiddleware(auth),
    )
  }

  async getRegistrationStatus(
    auth: User,
    input: GetRegistrationStatusInput,
  ): Promise<RegistrationStatus> {
    return this.apiWithAuth(auth).registrationParticipantsControllerGetStatus({
      applicationId: input.applicationId,
      fieldId: input.fieldId,
    })
  }

  async setRegistrationParticipants(
    auth: User,
    input: SetRegistrationParticipantsInput,
  ): Promise<RegistrationStatus> {
    return this.apiWithAuth(
      auth,
    ).registrationParticipantsControllerSetParticipants({
      applicationId: input.applicationId,
      fieldId: input.fieldId,
      setRegistrationParticipantsDto: {
        registrationSlotId: input.registrationSlotId,
        participantCount: input.participantCount,
      },
    })
  }

  async updateRegistrationParticipant(
    auth: User,
    input: UpdateRegistrationParticipantInput,
  ): Promise<RegistrationParticipant> {
    const { id, ...updateRegistrationParticipantDto } = input
    return this.apiWithAuth(
      auth,
    ).registrationParticipantsControllerUpdateParticipant({
      id,
      updateRegistrationParticipantDto,
    })
  }
}
