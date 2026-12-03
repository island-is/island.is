import { IsBoolean } from 'class-validator'

import { ApiProperty } from '@nestjs/swagger'

export class UpdateAppealVerdictAcquittalDto {
  @IsBoolean()
  @ApiProperty({ type: Boolean })
  readonly isAcquittedByPublicProsecutionOffice!: boolean
}
