import { ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsOptional,
  IsString,
  ValidateIf,
  ValidateNested,
} from 'class-validator'
import { RegistrationParticipantContactInfoDto } from './registrationParticipant.dto'

export class UpdateRegistrationParticipantDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String, nullable: true })
  nationalId?: string | null

  // May be left out but not set to null, the name column is required
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @ApiPropertyOptional()
  name?: string

  @IsOptional()
  @ValidateNested()
  @Type(() => RegistrationParticipantContactInfoDto)
  @ApiPropertyOptional({
    type: RegistrationParticipantContactInfoDto,
    nullable: true,
  })
  contactInfo?: RegistrationParticipantContactInfoDto | null
}
