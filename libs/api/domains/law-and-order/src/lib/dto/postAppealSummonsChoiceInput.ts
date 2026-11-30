import { Field, ID, InputType } from '@nestjs/graphql'
import { IsEnum, IsOptional, IsString } from 'class-validator'
import { AppealSummonsChoice } from '../models/law-and-order/appealSummons.model'

@InputType('LawAndOrderAppealSummonsChoiceInput')
export class PostAppealSummonsChoiceInput {
  @Field(() => ID)
  @IsString()
  caseId!: string

  @Field(() => AppealSummonsChoice)
  @IsEnum(AppealSummonsChoice)
  choice!: AppealSummonsChoice

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  lawyersNationalId?: string
}
