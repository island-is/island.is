import { Field, ID, ObjectType } from '@nestjs/graphql'

@ObjectType()
export class AppealVerdict {
  @Field(() => ID)
  readonly id!: string

  @Field(() => String, { nullable: true })
  readonly caseId?: string

  @Field(() => String, { nullable: true })
  readonly appealCaseId?: string

  @Field(() => String, { nullable: true })
  readonly defendantId?: string

  @Field(() => Boolean, { nullable: true })
  readonly isAcquittedByPublicProsecutionOffice?: boolean
}
