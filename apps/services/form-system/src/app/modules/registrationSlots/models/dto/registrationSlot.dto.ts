import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class RegistrationSlotDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  fieldId!: string

  @ApiProperty()
  instanceId!: string

  @ApiPropertyOptional({ type: Date, nullable: true })
  time?: Date | null

  @ApiProperty()
  location!: string

  @ApiPropertyOptional({ type: Number, nullable: true })
  maxParticipants?: number | null

  @ApiProperty()
  allowWaitingList!: boolean
}
