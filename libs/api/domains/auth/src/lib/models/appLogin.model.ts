import { Field, ID, ObjectType } from '@nestjs/graphql'

@ObjectType('AuthAppLogin')
export class AppLogin {
  @Field(() => ID)
  id!: string

  @Field(() => String, { nullable: true })
  deviceName?: string | null

  @Field(() => Date)
  created!: Date
}
