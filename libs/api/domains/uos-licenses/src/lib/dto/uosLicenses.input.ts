import { Field, InputType } from '@nestjs/graphql'
import { LocaleEnum } from '@island.is/nest/graphql'
import { UosLicenseKind } from '../models/enums'

@InputType('UosLicensesInput')
export class UosLicensesInput {
  @Field(() => UosLicenseKind, { nullable: true })
  kind?: UosLicenseKind

  @Field(() => LocaleEnum, { nullable: true, defaultValue: LocaleEnum.Is })
  locale?: LocaleEnum
}
