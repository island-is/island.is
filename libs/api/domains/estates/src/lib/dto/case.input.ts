import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator'
import { Field, InputType } from '@nestjs/graphql'

import { LocaleEnum } from '@island.is/nest/graphql'

@InputType('EstatesCaseInput')
export class CaseInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  caseId!: string

  @Field(() => LocaleEnum, { nullable: true, defaultValue: LocaleEnum.Is })
  @IsOptional()
  @IsEnum(LocaleEnum)
  locale?: LocaleEnum
}
