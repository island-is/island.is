import { Field, InputType } from '@nestjs/graphql'
import { IsString } from 'class-validator'

@InputType('LawAndOrderAppealSummonsInput')
export class GetAppealSummonsInput {
  @Field()
  @IsString()
  caseId!: string
}
