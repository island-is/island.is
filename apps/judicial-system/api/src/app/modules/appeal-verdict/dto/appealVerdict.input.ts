import {
  Allow,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsUUID,
  ValidateIf,
} from 'class-validator'

import { Field, ID, InputType } from '@nestjs/graphql'

import {
  InformationForDefendant,
  ServiceRequirement,
  VerdictAppealDecision,
} from '@island.is/judicial-system/types'

@InputType()
export class UpdateAppealVerdictInput {
  @Allow()
  @IsUUID()
  @Field(() => ID)
  readonly caseId!: string

  @Allow()
  @IsUUID()
  @Field(() => ID)
  readonly defendantId!: string

  @Allow()
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(ServiceRequirement)
  @Field(() => ServiceRequirement, { nullable: true })
  readonly serviceRequirement?: ServiceRequirement

  @Allow()
  @IsOptional()
  @IsEnum(VerdictAppealDecision)
  @Field(() => VerdictAppealDecision, { nullable: true })
  readonly appealDecision?: VerdictAppealDecision

  @Allow()
  @IsOptional()
  @IsArray()
  @IsEnum(InformationForDefendant, { each: true })
  @Field(() => [InformationForDefendant], { nullable: true })
  readonly serviceInformationForDefendant?: InformationForDefendant[]
}

@InputType()
export class SendAppealVerdictToServiceInput {
  @Allow()
  @IsUUID()
  @Field(() => ID)
  readonly caseId!: string

  @Allow()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  @Field(() => [ID])
  readonly defendantIds!: string[]
}

@InputType()
export class SyncAppealVerdictServiceStatusesInput {
  @Allow()
  @IsUUID()
  @Field(() => ID)
  readonly caseId!: string
}

@InputType()
export class UpdateAppealVerdictAcquittalInput {
  @Allow()
  @Field(() => ID)
  readonly caseId!: string

  @Allow()
  @Field(() => ID)
  readonly defendantId!: string

  @IsBoolean()
  @Field(() => Boolean)
  readonly isAcquittedByPublicProsecutionOffice!: boolean
}

@InputType()
export class ConfirmAppealVerdictServiceDecisionInput {
  @Allow()
  @IsUUID()
  @Field(() => ID)
  readonly caseId!: string
}

@InputType()
export class ClearAppealVerdictServiceDecisionConfirmationInput {
  @Allow()
  @IsUUID()
  @Field(() => ID)
  readonly caseId!: string
}
