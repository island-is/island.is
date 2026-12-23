import { Field, InputType } from '@nestjs/graphql'
import { IsBoolean } from 'class-validator'

@InputType('SocialInsuranceStraetoConsentInput')
export class StraetoConsentInput {
  @Field()
  @IsBoolean()
  isSharing!: boolean
}
