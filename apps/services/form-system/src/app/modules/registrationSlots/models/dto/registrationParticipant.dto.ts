import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsEmail, IsOptional, IsString } from 'class-validator'
import { RegistrationParticipantStatus } from '@island.is/form-system/shared'

export class RegistrationParticipantContactInfoDto {
  @IsOptional()
  @IsEmail()
  @ApiPropertyOptional({ type: String, nullable: true })
  email?: string | null

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String, nullable: true })
  phone?: string | null
}

export class RegistrationParticipantDto {
  @ApiProperty()
  id!: string

  @ApiProperty({
    description: 'Instance id of the registration slot the participant is in',
  })
  instanceId!: string

  @ApiPropertyOptional({ type: String, nullable: true })
  nationalId?: string | null

  @ApiProperty()
  name!: string

  @ApiPropertyOptional({
    type: RegistrationParticipantContactInfoDto,
    nullable: true,
  })
  contactInfo?: RegistrationParticipantContactInfoDto | null

  @ApiProperty({ enum: Object.values(RegistrationParticipantStatus) })
  status!: RegistrationParticipantStatus

  @ApiPropertyOptional({ type: Number, nullable: true })
  position?: number | null

  @ApiProperty({ type: Date })
  reservedAt!: Date

  @ApiPropertyOptional({
    description:
      'True when the participant is, or will be when submitted, on the waiting list',
  })
  onWaitingList?: boolean
}
