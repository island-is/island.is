import { Field, InputType } from '@nestjs/graphql'
import { IsString, MaxLength, MinLength } from 'class-validator'

@InputType('DirectorateOfEqualityApplyServiceProviderInput')
export class ApplyServiceProviderInput {
  @Field(() => String, {
    description: 'Name of the payroll system the organisation runs',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(256)
  payrollSystemName!: string
}
