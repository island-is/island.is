import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql'
import { Group } from './group.model'

export enum AppealSummonsChoice {
  CHOOSE = 'CHOOSE',
  WAIVE = 'WAIVE',
}

registerEnumType(AppealSummonsChoice, {
  name: 'LawAndOrderAppealSummonsChoice',
})

export enum AppealSummonsRole {
  DEFENDANT = 'DEFENDANT',
  CIVIL_CLAIMANT = 'CIVIL_CLAIMANT',
}

registerEnumType(AppealSummonsRole, {
  name: 'LawAndOrderAppealSummonsRole',
})

@ObjectType('LawAndOrderAppealSummons')
export class AppealSummons {
  @Field(() => ID)
  cacheId!: string

  @Field()
  caseId!: string

  @Field(() => AppealSummonsRole)
  role!: AppealSummonsRole

  @Field({ nullable: true })
  hasBeenServed?: boolean

  @Field({ nullable: true })
  hasChosen?: boolean

  @Field(() => AppealSummonsChoice, { nullable: true })
  choice?: AppealSummonsChoice

  @Field(() => AppealSummonsChoice, { nullable: true })
  defaultChoice?: AppealSummonsChoice

  @Field({ nullable: true })
  chosenLawyer?: string

  @Field({ nullable: true })
  canEditChoice?: boolean

  @Field({ nullable: true })
  courtContactInfo?: string

  @Field(() => [Group], { nullable: true })
  groups?: Array<Group>

  @Field({ nullable: true })
  confirmation?: string

  @Field({ nullable: true })
  description?: string

  @Field({ nullable: true })
  information?: string
}
