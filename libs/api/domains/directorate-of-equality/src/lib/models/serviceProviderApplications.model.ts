import { Field, ObjectType } from '@nestjs/graphql'

import { ServiceProviderApplication } from './serviceProviderApplication.model'

@ObjectType('DirectorateOfEqualityServiceProviderApplications')
export class ServiceProviderApplications {
  @Field(() => [ServiceProviderApplication], { description: 'Newest first' })
  items!: ServiceProviderApplication[]
}
