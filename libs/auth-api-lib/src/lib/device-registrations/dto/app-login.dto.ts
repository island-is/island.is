import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

/** A person's app login, as shown to them: no key material or SIM number. */
export class AppLoginDto {
  @ApiProperty()
  id!: string

  @ApiPropertyOptional({ nullable: true, type: String })
  deviceName?: string | null

  @ApiProperty()
  created!: Date
}
