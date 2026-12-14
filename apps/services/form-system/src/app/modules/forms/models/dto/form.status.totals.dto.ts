import { ApiProperty } from '@nestjs/swagger'

export class FormStatusTotalsDto {
  @ApiProperty({ type: 'integer' })
  published!: number

  @ApiProperty({ type: 'integer' })
  inDevelopment!: number

  @ApiProperty({ type: 'integer' })
  publishedBeingChanged!: number
}
