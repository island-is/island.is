import { Field, ObjectType } from '@nestjs/graphql'

import { ServiceProviderApplication } from './serviceProviderApplication.model'

@ObjectType('DirectorateOfEqualityServiceProviderApplications')
export class ServiceProviderApplications {
  @Field(() => Boolean, {
    description:
      'Whether the company is a live service provider now, from its provider record rather than its applications',
  })
  isServiceProvider!: boolean

  @Field(() => [ServiceProviderApplication], { description: 'Newest first' })
  items!: ServiceProviderApplication[]
}
