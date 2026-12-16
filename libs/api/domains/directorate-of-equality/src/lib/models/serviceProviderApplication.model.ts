import { Field, ID, ObjectType } from '@nestjs/graphql'

import { DirectorateOfEqualityServiceProviderApplicationStatus } from './enums'

@ObjectType('DirectorateOfEqualityServiceProviderApplication')
export class ServiceProviderApplication {
  @Field(() => ID)
  id!: string

  @Field(() => String, { description: 'The organisation’s name as recorded' })
  name!: string

  @Field(() => String)
  payrollSystemName!: string

  @Field(() => DirectorateOfEqualityServiceProviderApplicationStatus)
  status!: DirectorateOfEqualityServiceProviderApplicationStatus

  @Field(() => String, { description: 'ISO timestamp of submission' })
  createdAt!: string

  @Field(() => String, { nullable: true })
  submittedByName?: string | null

  @Field(() => String, { nullable: true })
  decidedAt?: string | null

  @Field(() => String, { nullable: true })
  rejectionReason?: string | null
}
