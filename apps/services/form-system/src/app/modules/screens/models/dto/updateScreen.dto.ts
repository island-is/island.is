import { ApiPropertyOptional } from '@nestjs/swagger'
import { LanguageType } from '../../../../dataTypes/languageType.model'
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator'
import { Type } from 'class-transformer'

export class UpdateScreenDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  identifier?: string

  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  @ApiPropertyOptional({
    type: LanguageType,
    description:
      'Omitted or null values preserve the existing name. Use empty translations to clear it.',
  })
  name?: LanguageType

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional()
  multiMax?: number

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional()
  isMulti?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional()
  shouldValidate?: boolean

  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  @ApiPropertyOptional({
    type: [String],
    nullable: true,
    description:
      'Omitted or null values preserve existing connections. Use an empty array to clear them.',
  })
  inputFieldIds?: string[] | null
}
