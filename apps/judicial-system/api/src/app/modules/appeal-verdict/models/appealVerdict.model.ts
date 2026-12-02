import { Field, ID, ObjectType } from '@nestjs/graphql'

import {
  InformationForDefendant,
  ServiceRequirement,
  VerdictAppealDecision,
  VerdictServiceStatus,
} from '@island.is/judicial-system/types'

@ObjectType()
export class AppealVerdict {
  @Field(() => ID)
  readonly id!: string

  @Field(() => String, { nullable: true })
  readonly created?: string

  @Field(() => String, { nullable: true })
  readonly modified?: string

  @Field(() => ID, { nullable: true })
  readonly caseId?: string

  @Field(() => ID, { nullable: true })
  readonly appealCaseId?: string

  @Field(() => ID, { nullable: true })
  readonly defendantId?: string

  @Field(() => String, { nullable: true })
  readonly externalPoliceDocumentId?: string

  @Field(() => ServiceRequirement, { nullable: true })
  readonly serviceRequirement?: ServiceRequirement

  @Field(() => String, { nullable: true })
  readonly sentToServiceDate?: string

  @Field(() => String, { nullable: true })
  readonly serviceDecisionConfirmedDate?: string

  @Field(() => VerdictServiceStatus, { nullable: true })
  readonly serviceStatus?: VerdictServiceStatus

  @Field(() => String, { nullable: true })
  readonly serviceDate?: string

  @Field(() => String, { nullable: true })
  readonly servedBy?: string

  @Field(() => String, { nullable: true })
  readonly comment?: string

  @Field(() => VerdictAppealDecision, { nullable: true })
  readonly appealDecision?: VerdictAppealDecision

  @Field(() => String, { nullable: true })
  readonly appealDate?: string

  @Field(() => [InformationForDefendant], { nullable: true })
  readonly serviceInformationForDefendant?: InformationForDefendant[]

  @Field(() => String, { nullable: true })
  readonly deliveredToDefenderNationalId?: string

  @Field(() => Boolean, { nullable: true })
  readonly isAcquittedByPublicProsecutionOffice?: boolean
}
