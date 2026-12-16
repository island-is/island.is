import { Field, ObjectType } from '@nestjs/graphql'

import { ServiceProviderApplication } from './serviceProviderApplication.model'

@ObjectType('DirectorateOfEqualityServiceProviderApplicationSummary')
export class ServiceProviderApplicationSummary {
  @Field(() => Boolean, {
    description:
      'Whether the company is a live service provider now, from its provider record rather than its applications',
  })
  isServiceProvider!: boolean

  @Field(() => ServiceProviderApplication, {
    nullable: true,
    description: 'The company’s newest application, if it has applied',
  })
  latestApplication?: ServiceProviderApplication | null
}
