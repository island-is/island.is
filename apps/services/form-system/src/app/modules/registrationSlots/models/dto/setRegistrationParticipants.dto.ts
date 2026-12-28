import { ApiProperty } from '@nestjs/swagger'
import { IsInt, IsUUID, Min } from 'class-validator'

export class SetRegistrationParticipantsDto {
  @IsUUID()
  @ApiProperty()
  registrationSlotId!: string

  @IsInt()
  @Min(0)
  @ApiProperty({
    description: 'Number of participants, 0 removes the reservation',
  })
  participantCount!: number
}
