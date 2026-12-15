import { Field, Int, ObjectType } from '@nestjs/graphql'

import { PrescribedItemRenewalBlockedReasonEnum } from './enums'

@ObjectType('HealthDirectoratePrescriptionRenewalTarget')
export class PrescriptionRenewalTarget {
  @Field(() => Int)
  groupId!: number

  @Field()
  nodeId!: string

  @Field()
  name!: string

  @Field({ nullable: true })
  description?: string

  @Field({ nullable: true })
  treatmentId?: string
}

@ObjectType('HealthDirectoratePrescriptionRenewalTargetsResult')
export class PrescriptionRenewalTargetsResult {
  @Field(() => [PrescriptionRenewalTarget])
  targets!: PrescriptionRenewalTarget[]

  @Field(() => PrescribedItemRenewalBlockedReasonEnum, { nullable: true })
  blockedReason?: PrescribedItemRenewalBlockedReasonEnum | null
}
