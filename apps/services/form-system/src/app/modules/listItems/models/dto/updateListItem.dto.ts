import { ApiPropertyOptional } from '@nestjs/swagger'
import { LanguageType } from '../../../../dataTypes/languageType.model'
import {
  IsBoolean,
  IsOptional,
  IsString,
  ValidateIf,
  ValidateNested,
} from 'class-validator'
import { Type } from 'class-transformer'

export class UpdateListItemDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  @ApiPropertyOptional({ type: LanguageType })
  label?: LanguageType

  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  @ApiPropertyOptional({ type: LanguageType })
  tooltip?: LanguageType

  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  @ApiPropertyOptional({ type: LanguageType })
  subLabel?: LanguageType

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  value?: string

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional()
  isSelected?: boolean

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean()
  @ApiPropertyOptional()
  isRequired?: boolean
}
