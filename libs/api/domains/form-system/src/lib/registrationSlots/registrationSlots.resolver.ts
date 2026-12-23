import {
  CurrentUser,
  IdsUserGuard,
  type User,
} from '@island.is/auth-nest-tools'
import { CodeOwner } from '@island.is/nest/core'
import { CodeOwners } from '@island.is/shared/constants'
import { UseGuards } from '@nestjs/common'
import { Args, Mutation, Resolver } from '@nestjs/graphql'
import {
  CreateRegistrationSlotInput,
  DeleteRegistrationSlotInput,
  UpdateRegistrationSlotInput,
} from '../../dto/registrationSlot.input'
import { RegistrationSlot } from '../../models/registrationSlot.model'
import { RegistrationSlotsService } from './registrationSlots.service'

@Resolver()
@UseGuards(IdsUserGuard)
@CodeOwner(CodeOwners.Advania)
export class RegistrationSlotsResolver {
  constructor(
    private readonly registrationSlotsService: RegistrationSlotsService,
  ) {}

  @Mutation(() => RegistrationSlot, {
    name: 'createFormSystemRegistrationSlot',
  })
  async createRegistrationSlot(
    @Args('input', { type: () => CreateRegistrationSlotInput })
    input: CreateRegistrationSlotInput,
    @CurrentUser() user: User,
  ): Promise<RegistrationSlot> {
    return this.registrationSlotsService.createRegistrationSlot(user, input)
  }

  @Mutation(() => Boolean, {
    name: 'updateFormSystemRegistrationSlot',
    nullable: true,
  })
  async updateRegistrationSlot(
    @Args('input', { type: () => UpdateRegistrationSlotInput })
    input: UpdateRegistrationSlotInput,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.registrationSlotsService.updateRegistrationSlot(user, input)
  }

  @Mutation(() => Boolean, {
    name: 'deleteFormSystemRegistrationSlot',
    nullable: true,
  })
  async deleteRegistrationSlot(
    @Args('input', { type: () => DeleteRegistrationSlotInput })
    input: DeleteRegistrationSlotInput,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.registrationSlotsService.deleteRegistrationSlot(user, input)
  }
}
