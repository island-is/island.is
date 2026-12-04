import { Field, ObjectType, Int } from '@nestjs/graphql'
import { LanguageType } from './languageType.model'
import { Field as FieldModel } from './field.model'
import { ValidationError } from './applications.model'
import { DisplayMetadata, Value } from './value.model'

@ObjectType('FormSystemScreen')
export class Screen {
  @Field(() => String)
  id!: string

  @Field(() => String, { nullable: true })
  identifier?: string

  @Field(() => String)
  sectionId!: string

  @Field(() => LanguageType, { nullable: true })
  name?: LanguageType

  @Field(() => Int, { nullable: true })
  displayOrder?: number

  @Field(() => Boolean, { nullable: true })
  isHidden?: boolean

  @Field(() => Boolean, { nullable: true })
  isCompleted?: boolean

  @Field(() => Int, { nullable: true })
  multiMax?: number

  @Field(() => Boolean, { nullable: true })
  isMulti?: boolean

  @Field(() => Boolean, { nullable: true })
  shouldValidate?: boolean

  @Field(() => [String], { nullable: true })
  inputFieldIds?: string[]

  @Field(() => ValidationError, { nullable: true })
  screenError?: ValidationError

  @Field(() => [FieldModel], { nullable: 'itemsAndList' })
  fields?: FieldModel[]
}

@ObjectType('FormSystemPopulationOption')
export class PopulationOption {
  @Field(() => Boolean, { nullable: true })
  isSelected?: boolean

  @Field(() => Value)
  json!: Value

  @Field(() => DisplayMetadata, { nullable: true })
  displayMetadata?: DisplayMetadata
}

@ObjectType('FormSystemNotificationResponse')
export class NotificationResponse {
  @Field(() => Boolean, { nullable: true })
  operationSuccessful?: boolean

  @Field(() => Screen, { nullable: true })
  screen?: Screen

  @Field(() => [PopulationOption], { nullable: true })
  populationOptions?: PopulationOption[]

  @Field(() => ValidationError, { nullable: true })
  screenError?: ValidationError
}
