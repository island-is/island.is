import { Field, Float, Int, ObjectType } from '@nestjs/graphql'

@ObjectType('DirectorateOfEqualityMeanHourlyWage')
export class MeanHourlyWage {
  @Field(() => Float, {
    nullable: true,
    description: 'Arithmetic mean regular hourly wage, kr./klst.',
  })
  male?: number

  @Field(() => Float, {
    nullable: true,
    description: 'Arithmetic mean regular hourly wage, kr./klst.',
  })
  female?: number

  @Field(() => Float, {
    nullable: true,
    description:
      'Arithmetic mean regular hourly wage of kynsegin, kr./klst.; null unless the report has kynsegin',
  })
  neutral?: number

  @Field(() => Int, {
    nullable: true,
    description:
      'Kynsegin rows the mean is over (usable wages only, not the full headcount); null unless the report has kynsegin',
  })
  neutralCount?: number
}
