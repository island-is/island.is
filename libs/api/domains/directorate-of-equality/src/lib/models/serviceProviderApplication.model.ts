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

  @Field(() => String, {
    nullable: true,
    description: 'Where the decision is emailed, as given in the application',
  })
  contactEmail?: string | null

  @Field(() => DirectorateOfEqualityServiceProviderApplicationStatus)
  status!: DirectorateOfEqualityServiceProviderApplicationStatus

  @Field(() => Date, { description: 'When the application was submitted' })
  createdAt!: Date

  @Field(() => String, { nullable: true })
  submittedByName?: string | null

  @Field(() => Date, { nullable: true })
  decidedAt?: Date | null

  @Field(() => String, { nullable: true })
  rejectionReason?: string | null
}
