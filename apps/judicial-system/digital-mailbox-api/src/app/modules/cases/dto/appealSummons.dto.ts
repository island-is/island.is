import { IsEnum, IsIn, IsNotEmpty, IsOptional } from 'class-validator'

import { ApiProperty } from '@nestjs/swagger'

import { IsNationalId } from '@island.is/nest/core'

import { DefenderChoice } from '@island.is/judicial-system/types'

const appealSummonsCounselChoices = [
  DefenderChoice.CHOOSE,
  DefenderChoice.WAIVE,
] as const

export class UpdateAppealSummonsDto {
  @IsNotEmpty()
  @IsEnum(DefenderChoice)
  @IsIn(appealSummonsCounselChoices)
  @ApiProperty({
    enum: DefenderChoice,
    description: 'Only CHOOSE or WAIVE are allowed for appeal summons',
  })
  defenderChoice!: DefenderChoice.CHOOSE | DefenderChoice.WAIVE

  @IsOptional()
  @IsNationalId()
  @ApiProperty({ type: String, required: false })
  defenderNationalId?: string
}
