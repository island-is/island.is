import { Field, Int, ObjectType } from '@nestjs/graphql'

@ObjectType('FormSystemFormStatusTotals')
export class FormStatusTotals {
  @Field(() => Int)
  published!: number

  @Field(() => Int)
  inDevelopment!: number

  @Field(() => Int)
  publishedBeingChanged!: number
}
