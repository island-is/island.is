import { Field, Int, ObjectType } from '@nestjs/graphql'
import { LanguageType } from './languageType.model'
import { DisplayMetadata, Value } from './value.model'

@ObjectType('FormSystemApplicationJsonValue')
export class ApplicationJsonValue {
  @Field(() => Int)
  order!: number

  @Field(() => Value)
  json!: Value

  @Field(() => DisplayMetadata, { nullable: true })
  displayMetadata?: DisplayMetadata
}

@ObjectType('FormSystemApplicationJsonFieldSettings')
export class ApplicationJsonFieldSettings {
  @Field(() => Boolean, { nullable: true })
  isDecimal?: boolean

  @Field(() => String, { nullable: true })
  applicantType?: string

  @Field(() => String, { nullable: true })
  assetType?: string

  @Field(() => String, { nullable: true })
  familyType?: string
}

@ObjectType('FormSystemApplicationJsonField')
export class ApplicationJsonField {
  @Field(() => String)
  identifier!: string

  @Field(() => String)
  screenIdentifier!: string

  @Field(() => LanguageType, { nullable: true })
  screenTitle?: LanguageType

  @Field(() => LanguageType, { nullable: true })
  fieldTitle?: LanguageType

  @Field(() => String)
  fieldType!: string

  @Field(() => ApplicationJsonFieldSettings, { nullable: true })
  fieldSettings?: ApplicationJsonFieldSettings

  @Field(() => [ApplicationJsonValue])
  values!: ApplicationJsonValue[]
}

@ObjectType('FormSystemApplicationJson')
export class ApplicationJson {
  @Field(() => String)
  id!: string

  @Field(() => String)
  organizationNationalId!: string

  @Field(() => String)
  slug!: string

  @Field(() => LanguageType, { nullable: true })
  formName?: LanguageType

  @Field(() => Boolean)
  isTest!: boolean

  @Field(() => String)
  status!: string

  @Field(() => Date, { nullable: true })
  submittedAt?: Date | null

  @Field(() => [ApplicationJsonField])
  fields!: ApplicationJsonField[]
}
