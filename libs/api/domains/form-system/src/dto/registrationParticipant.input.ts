import { Field, InputType, Int } from '@nestjs/graphql'

@InputType('FormSystemGetRegistrationStatusInput')
export class GetRegistrationStatusInput {
  @Field(() => String)
  applicationId!: string

  @Field(() => String)
  fieldId!: string
}

@InputType('FormSystemSetRegistrationParticipantsInput')
export class SetRegistrationParticipantsInput {
  @Field(() => String)
  applicationId!: string

  @Field(() => String)
  fieldId!: string

  @Field(() => String)
  registrationSlotId!: string

  @Field(() => Int)
  participantCount!: number
}

@InputType('FormSystemRegistrationParticipantContactInfoInput')
export class RegistrationParticipantContactInfoInput {
  @Field(() => String, { nullable: true })
  email?: string | null

  @Field(() => String, { nullable: true })
  phone?: string | null
}

@InputType('FormSystemUpdateRegistrationParticipantInput')
export class UpdateRegistrationParticipantInput {
  @Field(() => String)
  id!: string

  @Field(() => String, { nullable: true })
  nationalId?: string | null

  @Field(() => String, { nullable: true })
  name?: string

  @Field(() => RegistrationParticipantContactInfoInput, { nullable: true })
  contactInfo?: RegistrationParticipantContactInfoInput | null
}
