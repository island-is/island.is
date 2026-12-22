import { ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator'

export class UpdateRegistrationSlotDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  instanceId?: string

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ type: Date, nullable: true })
  time?: string | null

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  location?: string

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ type: Number, nullable: true })
  maxParticipants?: number | null

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional()
  allowWaitingList?: boolean
}
