import { Field, ID, ObjectType } from '@nestjs/graphql'
import { UosLicenseKind, UosLicenseStatus } from './enums'

@ObjectType('UosLicense')
export class UosLicense {
  @Field(() => ID, { description: 'License or registration number' })
  id!: string

  @Field(() => UosLicenseKind)
  kind!: UosLicenseKind

  @Field(() => UosLicenseStatus)
  status!: UosLicenseStatus

  @Field({ nullable: true })
  title?: string

  @Field({ nullable: true, description: 'License type, e.g. Starfsleyfi' })
  type?: string

  @Field({ nullable: true })
  category?: string

  @Field({ nullable: true, description: 'Field, e.g. Jarðhiti' })
  field?: string

  @Field({ nullable: true })
  area?: string

  @Field()
  offshore!: boolean

  @Field(() => [String])
  licensees!: Array<string>

  @Field({ nullable: true, description: 'Issuing authority' })
  issuer?: string

  @Field(() => Date, { nullable: true })
  issuedDate?: Date

  @Field(() => Date, { nullable: true })
  validFrom?: Date

  @Field(() => Date, { nullable: true })
  validTo?: Date

  @Field({ nullable: true, description: 'Public URL to the license PDF' })
  documentUrl?: string

  @Field(() => Date, { nullable: true })
  lastModified?: Date
}
