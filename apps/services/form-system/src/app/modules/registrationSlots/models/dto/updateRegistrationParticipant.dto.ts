import { ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsOptional, IsString, ValidateNested } from 'class-validator'
import { RegistrationParticipantContactInfoDto } from './registrationParticipant.dto'

export class UpdateRegistrationParticipantDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String, nullable: true })
  nationalId?: string | null

  @IsOptional()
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
