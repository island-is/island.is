import { Field, InputType } from '@nestjs/graphql'
import { ScreenInput } from './screen.input'

@InputType('FormSystemNotificationInput')
export class NotificationInput {
  @Field(() => String, { nullable: true })
  fieldId?: string

  @Field(() => String, { nullable: false })
  applicationId!: string

  @Field(() => String, { nullable: false })
  nationalId!: string

  @Field(() => String, { nullable: false })
  actorNationalId!: string

  @Field(() => String, { nullable: false })
  organizationNationalId!: string

  @Field(() => String, { nullable: false })
  slug!: string

  @Field(() => Boolean, { nullable: false })
  isTest!: boolean

  @Field(() => String, { nullable: false })
  command!: string

  @Field(() => ScreenInput, { nullable: true })
  screenDto?: ScreenInput
}
