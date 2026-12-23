import { Field, Int, ObjectType } from '@nestjs/graphql'

@ObjectType('FormSystemRegistrationSlot')
export class RegistrationSlot {
  @Field(() => String)
  id!: string

  @Field(() => String, { nullable: true })
  fieldId?: string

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

  @Field(() => Int)
  maxParticipantsPerRegistration!: number

  @Field(() => Boolean, { nullable: true })
  allowWaitingList?: boolean
}
