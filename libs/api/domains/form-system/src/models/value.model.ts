import { Field, Float, Int, ObjectType } from '@nestjs/graphql'
import { ApplicationEventDto } from './applications.model'
import { Month } from './month.model'
import { LanguageType } from './languageType.model'

@ObjectType('FormSystemValue')
export class Value {
  @Field(() => String, { nullable: true })
  text?: string

  @Field(() => Float, { nullable: true })
  number?: number

  @Field(() => Date, { nullable: true })
  date?: Date | null

  @Field(() => LanguageType, { nullable: true })
  label?: LanguageType

  @Field(() => String, { nullable: true })
  value?: string

  @Field(() => String, { nullable: true })
  nationalId?: string

  @Field(() => String, { nullable: true })
  name?: string

  @Field(() => String, { nullable: true })
  address?: string

  @Field(() => String, { nullable: true })
  postalCode?: string

  @Field(() => String, { nullable: true })
  municipality?: string

  @Field(() => String, { nullable: true })
  jobTitle?: string

  @Field(() => String, { nullable: true })
  altName?: string

  @Field(() => String, { nullable: true })
  homestayNumber?: string

  @Field(() => String, { nullable: true })
  propertyNumber?: string

  @Field(() => Int, { nullable: true })
  totalDays?: number

  @Field(() => Int, { nullable: true })
  totalAmount?: number

  @Field(() => Int, { nullable: true })
  year?: number

  @Field(() => Boolean, { nullable: true })
  isNullReport?: boolean

  @Field(() => [Month], { nullable: 'itemsAndList' })
  months?: Month[] | null

  @Field(() => String, { nullable: true })
  email?: string

  @Field(() => String, { nullable: true })
  iskNumber?: string

  @Field(() => Boolean, { nullable: true })
  checkboxValue?: boolean

  @Field(() => String, { nullable: true })
  phoneNumber?: string

  @Field(() => String, { nullable: true })
  bankAccount?: string

  @Field(() => String, { nullable: true })
  time?: string

  @Field(() => [String], { nullable: 'itemsAndList' })
  s3Key?: string[]

  @Field(() => Boolean, { nullable: true })
  isLoggedInUser?: boolean

  @Field(() => String, { nullable: true })
  paymentCode?: string

  @Field(() => String, { nullable: true })
  maritalStatus?: string

  @Field(() => String, { nullable: true })
  status?: string

  @Field(() => String, { nullable: true })
  participantId?: string

  @Field(() => String, { nullable: true })
  registrationNumber?: string

  @Field(() => String, { nullable: true })
  model?: string

  @Field(() => LanguageType, { nullable: true })
  color?: LanguageType
}

@ObjectType('FormSystemDisplayMetadata')
export class DisplayMetadata {
  @Field(() => Boolean, { nullable: true })
  isRequired?: boolean

  @Field(() => LanguageType, { nullable: true })
  label?: LanguageType

  @Field(() => LanguageType, { nullable: true })
  subLabel?: LanguageType

  @Field(() => LanguageType, { nullable: true })
  tooltip?: LanguageType
}

@ObjectType('FormSystemValueDto')
export class ValueDto {
  @Field(() => String, { nullable: true })
  id?: string

  @Field(() => String, { nullable: true })
  fieldId?: string

  @Field(() => String, { nullable: true })
  applicationId?: string

  @Field(() => String, { nullable: true })
  fieldType?: string

  @Field(() => Int, { nullable: true })
  order?: number

  @Field(() => Value, { nullable: true })
  json?: Value

  @Field(() => DisplayMetadata, { nullable: true })
  displayMetadata?: DisplayMetadata

  @Field(() => [ApplicationEventDto], { nullable: 'itemsAndList' })
  events?: ApplicationEventDto[]
}
