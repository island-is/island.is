import {
  CurrentUser,
  IdsUserGuard,
  type User,
} from '@island.is/auth-nest-tools'
import { CodeOwner } from '@island.is/nest/core'
import { CodeOwners } from '@island.is/shared/constants'
import { UseGuards } from '@nestjs/common'
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql'
import {
  GetRegistrationStatusInput,
  SetRegistrationParticipantsInput,
  UpdateRegistrationParticipantInput,
} from '../../dto/registrationParticipant.input'
import {
  RegistrationParticipant,
  RegistrationStatus,
} from '../../models/registrationParticipant.model'
import { RegistrationParticipantsService } from './registrationParticipants.service'

@Resolver()
@UseGuards(IdsUserGuard)
@CodeOwner(CodeOwners.Advania)
export class RegistrationParticipantsResolver {
  constructor(
    private readonly registrationParticipantsService: RegistrationParticipantsService,
  ) {}

  @Query(() => RegistrationStatus, {
    name: 'formSystemRegistrationStatus',
    nullable: true,
  })
  async getRegistrationStatus(
    @Args('input', { type: () => GetRegistrationStatusInput })
    input: GetRegistrationStatusInput,
    @CurrentUser() user: User,
  ): Promise<RegistrationStatus> {
    return this.registrationParticipantsService.getRegistrationStatus(
      user,
      input,
    )
  }

  @Mutation(() => RegistrationStatus, {
    name: 'setFormSystemRegistrationParticipants',
  })
  async setRegistrationParticipants(
    @Args('input', { type: () => SetRegistrationParticipantsInput })
    input: SetRegistrationParticipantsInput,
    @CurrentUser() user: User,
  ): Promise<RegistrationStatus> {
    return this.registrationParticipantsService.setRegistrationParticipants(
      user,
      input,
    )
  }

  @Mutation(() => RegistrationParticipant, {
    name: 'updateFormSystemRegistrationParticipant',
  })
  async updateRegistrationParticipant(
    @Args('input', { type: () => UpdateRegistrationParticipantInput })
    input: UpdateRegistrationParticipantInput,
    @CurrentUser() user: User,
  ): Promise<RegistrationParticipant> {
    return this.registrationParticipantsService.updateRegistrationParticipant(
      user,
      input,
    )
  }
}
