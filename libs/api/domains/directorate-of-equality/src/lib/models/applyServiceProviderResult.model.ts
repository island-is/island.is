import { Field, ObjectType } from '@nestjs/graphql'

@ObjectType('DirectorateOfEqualityApplyServiceProviderResult')
export class ApplyServiceProviderResult {
  @Field(() => Boolean)
  success!: boolean

  @Field(() => String, {
    nullable: true,
    description:
      'Why the application was refused, in Icelandic, when DMR gave a reason',
  })
  errorMessage?: string | null
}
