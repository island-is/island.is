import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator'

import { ApiProperty } from '@nestjs/swagger'

const DIGITS_ONLY = /^\d+$/

export class UploadPoliceCaseFileDto {
  // The police system identifies its documents by a number, so only digits
  // are allowed
  @IsNotEmpty()
  @IsString()
  @MaxLength(20)
  @Matches(DIGITS_ONLY)
  @ApiProperty({ type: String })
  readonly id!: string

  @IsNotEmpty()
  @IsString()
  @ApiProperty({ type: String })
  readonly name!: string
}
