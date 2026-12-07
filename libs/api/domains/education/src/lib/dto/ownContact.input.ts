import { Field, InputType } from '@nestjs/graphql'
import { IsOptional, IsString } from 'class-validator'

@InputType('EducationUpdateOwnContactInput')
export class UpdateOwnContactInput {
  @IsOptional()
  @IsString()
  @Field(() => String, {
    nullable: true,
    description:
      'The email to store. Null clears the stored email, and so does omitting the field: every update replaces both values, so send the current email to keep it.',
  })
  email?: string | null

  @IsOptional()
  @IsString()
  @Field(() => String, {
    nullable: true,
    description:
      'The phone number to store. Null clears the stored phone number, and so does omitting the field: every update replaces both values, so send the current phone number to keep it.',
  })
  phone?: string | null
}
