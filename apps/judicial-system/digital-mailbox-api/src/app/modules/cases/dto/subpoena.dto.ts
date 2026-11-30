import { IsEnum, IsNotEmpty, IsOptional } from 'class-validator'

import { ApiProperty } from '@nestjs/swagger'

import { IsNationalId } from '@island.is/nest/core'

import { DefenderChoice } from '@island.is/judicial-system/types'

export class UpdateSubpoenaDto {
  @IsNotEmpty()
  @IsEnum(DefenderChoice)
  @ApiProperty({ enum: DefenderChoice })
  defenderChoice!: DefenderChoice

  @IsOptional()
  @IsNationalId()
  @ApiProperty({ type: String, required: false })
  defenderNationalId?: string
}
