import { IsArray, IsEnum, IsOptional } from 'class-validator'

import { ApiPropertyOptional } from '@nestjs/swagger'

import {
  InformationForDefendant,
  ServiceRequirement,
  VerdictAppealDecision,
} from '@island.is/judicial-system/types'

export class UpdateAppealVerdictDto {
  @IsOptional()
  @IsEnum(ServiceRequirement)
  @ApiPropertyOptional({ enum: ServiceRequirement })
  readonly serviceRequirement?: ServiceRequirement

  @IsOptional()
  @IsEnum(VerdictAppealDecision)
  @ApiPropertyOptional({ enum: VerdictAppealDecision })
  readonly appealDecision?: VerdictAppealDecision

  @IsOptional()
  @IsArray()
  @IsEnum(InformationForDefendant, { each: true })
  @ApiPropertyOptional({ enum: InformationForDefendant, isArray: true })
  readonly serviceInformationForDefendant?: InformationForDefendant[]
}
