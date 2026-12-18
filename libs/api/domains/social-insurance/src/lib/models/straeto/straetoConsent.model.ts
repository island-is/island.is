import { Field, ObjectType } from '@nestjs/graphql'

@ObjectType('SocialInsuranceStraetoConsent')
export class StraetoConsent {
  @Field()
  canShare!: boolean

  @Field()
  isSharing!: boolean
}
