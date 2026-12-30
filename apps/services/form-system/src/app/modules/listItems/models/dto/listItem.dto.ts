import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { LanguageType } from '../../../../dataTypes/languageType.model'
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator'
import { Type } from 'class-transformer'

export class ListItemDto {
  @ApiProperty()
  @IsString()
  id!: string

  @ApiProperty({ type: LanguageType })
  @ValidateNested()
  @Type(() => LanguageType)
  label!: LanguageType

  @IsOptional()
  @ApiPropertyOptional({ type: LanguageType })
  @ValidateNested()
  @Type(() => LanguageType)
  tooltip?: LanguageType

  @IsOptional()
  @ApiPropertyOptional({ type: LanguageType })
  @ValidateNested()
  @Type(() => LanguageType)
  subLabel?: LanguageType

  @ApiProperty()
  @IsString()
  value!: string

  @ApiProperty()
  @IsNumber()
  displayOrder!: number

  @ApiProperty()
  @IsBoolean()
  isSelected!: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional()
  isRequired?: boolean
}
