import { Field, ObjectType } from '@nestjs/graphql'

@ObjectType('DirectorateOfEqualityCompany')
export class Company {
  @Field(() => Boolean)
  equalityPlanRequired!: boolean

  @Field(() => Date, { nullable: true })
  nextEqualityPlanDeadline?: Date

  @Field(() => Boolean)
  equalityPlanOverdue!: boolean

  @Field(() => Boolean)
  salaryReportRequired!: boolean

  @Field(() => Date, { nullable: true })
  nextSalaryReportDeadline?: Date

  @Field(() => Boolean)
  salaryReportOverdue!: boolean

  @Field(() => Date, {
    nullable: true,
    description:
      'When the company was approved as a service provider; null when it is not one',
  })
  serviceProviderApprovedAt?: Date
}
