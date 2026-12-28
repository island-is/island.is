import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { RegistrationParticipantDto } from './registrationParticipant.dto'
import { RegistrationSlotDto } from './registrationSlot.dto'

export class RegistrationSlotAvailabilityDto extends RegistrationSlotDto {
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Free seats in the slot, null when the slot has no limit',
  })
  availableSeats?: number | null

  @ApiProperty({
    description:
      'Highest number of participants the application can choose in the slot',
  })
  maxSelectable!: number
}

export class RegistrationStatusDto {
  @ApiProperty()
  fieldId!: string

  @ApiProperty({ type: [RegistrationSlotAvailabilityDto] })
  slots!: RegistrationSlotAvailabilityDto[]

  @ApiPropertyOptional({ type: String, nullable: true })
  selectedSlotId?: string | null

  @ApiProperty({
    description:
      'True when the reservation of the application has expired and must be renewed',
  })
  reservationExpired!: boolean

  @ApiProperty({ type: [RegistrationParticipantDto] })
  participants!: RegistrationParticipantDto[]
}
