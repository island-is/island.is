import { ApiProperty } from '@nestjs/swagger'
import { IsNotEmpty, IsString } from 'class-validator'

export class CreateRegistrationSlotDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty()
  fieldId!: string
}
