import { Allow, IsBoolean } from 'class-validator'

import { Field, ID, InputType } from '@nestjs/graphql'

@InputType()
export class UpdateAppealVerdictAcquittalInput {
  @Allow()
  @Field(() => ID)
  readonly caseId!: string

  @Allow()
  @Field(() => ID)
  readonly defendantId!: string

  @IsBoolean()
  @Field(() => Boolean)
  readonly isAcquittedByPublicProsecutionOffice!: boolean
}
