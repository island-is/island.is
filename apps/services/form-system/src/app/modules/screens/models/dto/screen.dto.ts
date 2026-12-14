import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { LanguageType } from '../../../../dataTypes/languageType.model'
import { FieldDto } from '../../../fields/models/dto/field.dto'
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator'
import { Type } from 'class-transformer'
import { ValidationErrorDto } from './validationError.dto'

export class ScreenDto {
  @ApiProperty()
  @IsString()
  id!: string

  @ApiProperty()
  @IsString()
  identifier!: string

  @ApiProperty()
  @IsString()
  sectionId!: string

  @ApiProperty({ type: LanguageType })
  @ValidateNested()
  @Type(() => LanguageType)
  name!: LanguageType

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  displayOrder!: number

  @ApiProperty()
  @IsBoolean()
  isHidden!: boolean

  @ApiProperty()
  @IsBoolean()
  isCompleted!: boolean

  @ApiProperty()
  @IsNumber()
  multiMax!: number

  @ApiProperty()
  @IsBoolean()
  isMulti!: boolean

  @ApiProperty()
  @IsBoolean()
  shouldValidate!: boolean

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ApiPropertyOptional({ type: [String] })
  inputFieldIds?: string[]

  @ApiPropertyOptional({ type: ValidationErrorDto })
  @Type(() => ValidationErrorDto)
  @IsOptional()
  @ValidateNested()
  screenError?: ValidationErrorDto

  @IsOptional()
  @ApiPropertyOptional({ type: [FieldDto] })
  @ValidateNested({ each: true })
  @Type(() => FieldDto)
  fields?: FieldDto[]
}
