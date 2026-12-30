import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class RegistrationSlotDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  fieldId!: string

  @ApiProperty()
  instanceId!: string

  @ApiPropertyOptional({ type: Date, nullable: true })
  startDate?: Date | null

  @ApiPropertyOptional({ type: Date, nullable: true })
  endDate?: Date | null

  @ApiProperty()
  location!: string

  @ApiPropertyOptional({ type: Number, nullable: true })
  maxParticipants?: number | null

  @ApiProperty()
  maxParticipantsPerRegistration!: number

  @ApiProperty()
  allowWaitingList!: boolean
}
