import { Field, Float, Int, ObjectType } from '@nestjs/graphql'

import {
  DirectorateOfEqualityNeutralComparisonBlocker,
  DirectorateOfEqualityNeutralComparisonWarning,
  DirectorateOfEqualityNeutralGapDirection,
} from './enums'

@ObjectType('DirectorateOfEqualityNeutralGap')
export class NeutralGap {
  @Field(() => Float, { description: 'Magnitude in percent' })
  percent!: number

  @Field(() => DirectorateOfEqualityNeutralGapDirection)
  direction!: DirectorateOfEqualityNeutralGapDirection
}

@ObjectType('DirectorateOfEqualityNeutralComparisonCounts')
export class NeutralComparisonCounts {
  @Field(() => Int, { description: 'Men with a usable hourly wage' })
  male!: number

  @Field(() => Int, { description: 'Kynsegin with a usable hourly wage' })
  neutral!: number

  @Field(() => Int, {
    description: 'Kynsegin rows excluded for a non-positive hourly wage',
  })
  excluded!: number
}

@ObjectType('DirectorateOfEqualityNeutralComparison')
export class NeutralComparison {
  @Field(() => Boolean, {
    description: 'False when blocked; blockers say why',
  })
  available!: boolean

  @Field(() => [DirectorateOfEqualityNeutralComparisonBlocker])
  blockers!: DirectorateOfEqualityNeutralComparisonBlocker[]

  @Field(() => [DirectorateOfEqualityNeutralComparisonWarning], {
    description:
      'Caveats on the computed comparison; the comparison is still available',
  })
  warnings!: DirectorateOfEqualityNeutralComparisonWarning[]

  @Field(() => NeutralGap, {
    nullable: true,
    description: 'Unadjusted (óleiðréttur) gap men vs kynsegin',
  })
  rawGap?: NeutralGap

  @Field(() => NeutralGap, {
    nullable: true,
    description:
      'Adjusted (leiðréttur) gap men vs kynsegin; for information only, never tested against the benchmark',
  })
  adjustedGap?: NeutralGap

  @Field(() => NeutralComparisonCounts)
  counts!: NeutralComparisonCounts

  @Field(() => Int, {
    nullable: true,
    description:
      'Full kynsegin headcount, including rows excluded for a non-positive wage',
  })
  headcount?: number
}
