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
  time?: Date | null

  @Field(() => String, { nullable: true })
  location?: string

  @Field(() => Int, { nullable: true })
  maxParticipants?: number | null

  @Field(() => Boolean, { nullable: true })
  allowWaitingList?: boolean
}
