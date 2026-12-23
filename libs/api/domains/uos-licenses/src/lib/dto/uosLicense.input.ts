import { Field, InputType } from '@nestjs/graphql'
import { LocaleEnum } from '@island.is/nest/graphql'

@InputType('UosLicenseInput')
export class UosLicenseInput {
  @Field()
  id!: string

  @Field(() => LocaleEnum, { nullable: true, defaultValue: LocaleEnum.Is })
  locale?: LocaleEnum
}
