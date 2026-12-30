import { InputType, Field, Int, Float } from '@nestjs/graphql'
import { ApplicationEventDtoInput } from './application.input'
import { LanguageTypeInput } from './languageType.input'

@InputType('FormSystemMonthInput')
export class MonthInput {
  @Field(() => Int, { nullable: true })
  month?: number

  @Field(() => Int, { nullable: true })
  amount?: number

  @Field(() => [Int], { nullable: true })
  days?: number[]
}

@InputType('FormSystemValueInput')
export class ValueInput {
  @Field(() => String, { nullable: true })
  text?: string

  @Field(() => Float, { nullable: true })
  number?: number

  @Field(() => Date, { nullable: true })
  date?: Date | null

  @Field(() => LanguageTypeInput, { nullable: true })
  label?: LanguageTypeInput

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

  @Field(() => [MonthInput], { nullable: 'itemsAndList' })
  months?: MonthInput[] | null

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

  @Field(() => [String], { nullable: true })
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

  @Field(() => LanguageTypeInput, { nullable: true })
  color?: LanguageTypeInput
}

@InputType('FormSystemValueDtoInput')
export class ValueDtoInput {
  @Field(() => String, { nullable: true })
  id?: string

  @Field(() => Int, { nullable: true })
  order?: number

  @Field(() => ValueInput, { nullable: true })
  json?: ValueInput

  @Field(() => [ApplicationEventDtoInput], { nullable: 'itemsAndList' })
  events?: ApplicationEventDtoInput[]
}
