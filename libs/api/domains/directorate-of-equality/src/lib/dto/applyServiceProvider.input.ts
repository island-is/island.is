import { Field, InputType } from '@nestjs/graphql'
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

@InputType('DirectorateOfEqualityApplyServiceProviderInput')
export class ApplyServiceProviderInput {
  @Field(() => String, {
    description: 'Name of the payroll system the organisation runs',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(256)
  payrollSystemName!: string

  // DMR validates the address itself and answers 400 with a reason.
  @Field(() => String, {
    nullable: true,
    description:
      'Where Jafnréttisstofa emails its decision. Without it no email is sent',
  })
  @IsOptional()
  @IsString()
  @MaxLength(320)
  contactEmail?: string | null
}
