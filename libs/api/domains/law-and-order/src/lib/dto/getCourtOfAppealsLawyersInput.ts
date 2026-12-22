import { Field, InputType } from '@nestjs/graphql'
import { IsEnum } from 'class-validator'
import { AppealSummonsRole } from '../models/law-and-order/appealSummons.model'

@InputType('LawAndOrderCourtOfAppealsLawyersInput')
export class GetCourtOfAppealsLawyersInput {
  @Field(() => AppealSummonsRole)
  @IsEnum(AppealSummonsRole)
  role!: AppealSummonsRole
}
