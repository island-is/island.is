import { Field, Int, ObjectType } from '@nestjs/graphql'
import { LanguageType } from './languageType.model'
import { ListItem } from './listItem.model'

@ObjectType('FormSystemFieldSettings')
export class FieldSettings {
  @Field(() => Boolean, { nullable: true })
  shouldPopulate?: boolean

  @Field(() => Boolean, { nullable: true })
  isReadonly?: boolean

  @Field(() => [String], { nullable: true })
  inputFieldIds?: string[] | null

  @Field(() => Int, { nullable: true })
  minValue?: number

  @Field(() => Int, { nullable: true })
  maxValue?: number

  @Field(() => Boolean, { nullable: true })
  isDecimal?: boolean

  @Field(() => Int, { nullable: true })
  minLength?: number

  @Field(() => Int, { nullable: true })
  maxLength?: number

  @Field(() => Date, { nullable: true })
  minDate?: Date | null

  @Field(() => Date, { nullable: true })
  maxDate?: Date | null

  @Field(() => Int, { nullable: true })
  minDateDaysFromToday?: number

  @Field(() => Int, { nullable: true })
  maxDateDaysFromToday?: number

  @Field(() => Int, { nullable: true })
  minAmount?: number

  @Field(() => Int, { nullable: true })
  maxAmount?: number

  @Field(() => [String], { nullable: true })
  fieldsToSum?: string[] | null

  @Field(() => Int, { nullable: true })
  year?: number

  @Field(() => Boolean, { nullable: true })
  hasLink?: boolean

  @Field(() => String, { nullable: true })
  url?: string

  @Field(() => LanguageType, { nullable: true })
  buttonText?: LanguageType

  @Field(() => Boolean, { nullable: true })
  hasPropertyInput?: boolean

  @Field(() => Boolean, { nullable: true })
  hasPropertyList?: boolean

  @Field(() => [ListItem], { nullable: 'itemsAndList' })
  list?: ListItem[]

  @Field(() => String, { nullable: true })
  listType?: string

  @Field(() => String, { nullable: true })
  fileTypes?: string

  @Field(() => Int, { nullable: true })
  fileMaxSize?: number

  @Field(() => Int, { nullable: true })
  maxFiles?: number

  @Field(() => String, { nullable: true })
  timeInterval?: string

  @Field(() => Boolean, { nullable: true })
  isLarge?: boolean

  @Field(() => Boolean, { nullable: true })
  isSingleColumn?: boolean

  @Field(() => Boolean, { nullable: true })
  isCheckboxGroup?: boolean

  @Field(() => Boolean, { nullable: true })
  requireAllCheckboxes?: boolean

  @Field(() => Boolean, { nullable: true })
  zendeskIsCustomField?: boolean

  @Field(() => String, { nullable: true })
  zendeskCustomFieldId?: string

  @Field(() => String, { nullable: true })
  applicantType?: string

  @Field(() => String, { nullable: true })
  assetType?: string

  @Field(() => String, { nullable: true })
  familyType?: string

  @Field(() => LanguageType, { nullable: true })
  subLabel?: LanguageType

  @Field(() => Boolean, { nullable: true })
  isAddressRequired?: boolean

  @Field(() => Boolean, { nullable: true })
  isPhoneRequired?: boolean

  @Field(() => Boolean, { nullable: true })
  isEmailRequired?: boolean

  @Field(() => Boolean, { nullable: true })
  fetchEmailFromMyPages?: boolean

  @Field(() => Boolean, { nullable: true })
  fetchBankAccountFromMyPages?: boolean

  @Field(() => String, { nullable: true })
  chargeItemCode?: string

  @Field(() => String, { nullable: true })
  chargeItemName?: string

  @Field(() => String, { nullable: true })
  chargeType?: string

  @Field(() => String, { nullable: true })
  performingOrgID?: string

  @Field(() => String, { nullable: true })
  quantityProviderId?: string

  @Field(() => Int, { nullable: true })
  priceAmount?: number

  @Field(() => Boolean, { nullable: true })
  chooseQuantity?: boolean

  @Field(() => Boolean, { nullable: true })
  isDropdown?: boolean

  @Field(() => String, { nullable: true })
  paymentQuantityId?: string

  @Field(() => Boolean, { nullable: true })
  showAddress?: boolean
  @Field(() => String, { nullable: true })
  zendeskTicketFieldId?: string

  @Field(() => String, { nullable: true })
  zendeskCustomObjectKey?: string

  @Field(() => String, { nullable: true })
  dataSourceUrl?: string
}
