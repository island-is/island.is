import { Field, InputType, Int } from '@nestjs/graphql'

@InputType('FormSystemCreateRegistrationSlotDtoInput')
export class CreateRegistrationSlotDtoInput {
  @Field(() => String)
  fieldId!: string
}

@InputType('FormSystemCreateRegistrationSlotInput')
export class CreateRegistrationSlotInput {
  @Field(() => CreateRegistrationSlotDtoInput)
  createRegistrationSlotDto!: CreateRegistrationSlotDtoInput
}

@InputType('FormSystemDeleteRegistrationSlotInput')
export class DeleteRegistrationSlotInput {
  @Field(() => String)
  id!: string
}

@InputType('FormSystemUpdateRegistrationSlotDtoInput')
export class UpdateRegistrationSlotDtoInput {
  @Field(() => String, { nullable: true })
  instanceId?: string

  @Field(() => Date, { nullable: true })
  startDate?: Date | null

  @Field(() => Date, { nullable: true })
  endDate?: Date | null

  @Field(() => String, { nullable: true })
  location?: string

  @Field(() => Int, { nullable: true })
  maxParticipants?: number | null

  @Field(() => Int, { nullable: true })
  maxParticipantsPerRegistration?: number

  @Field(() => Boolean, { nullable: true })
  allowWaitingList?: boolean
}

@InputType('FormSystemUpdateRegistrationSlotInput')
export class UpdateRegistrationSlotInput {
  @Field(() => String)
  id!: string

  @Field(() => UpdateRegistrationSlotDtoInput)
  updateRegistrationSlotDto!: UpdateRegistrationSlotDtoInput
}
