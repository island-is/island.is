import { ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator'

export class UpdateRegistrationSlotDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  instanceId?: string

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ type: Date, nullable: true })
  startDate?: string | null

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ type: Date, nullable: true })
  endDate?: string | null

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  location?: string

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ type: Number, nullable: true })
  maxParticipants?: number | null

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(1)
  @ApiPropertyOptional()
  maxParticipantsPerRegistration?: number

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional()
  allowWaitingList?: boolean
}
