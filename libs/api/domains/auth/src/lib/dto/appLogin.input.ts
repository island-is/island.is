import { Field, ID, InputType } from '@nestjs/graphql'

@InputType('RemoveAuthAppLoginInput')
export class RemoveAppLoginInput {
  @Field(() => ID)
  id!: string
}
