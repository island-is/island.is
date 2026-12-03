import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { ScreenDto } from '../../../screens/models/dto/screen.dto'
import { IsArray, IsOptional, ValidateNested } from 'class-validator'
import { Type } from 'class-transformer'
import { ValidationErrorDto } from '../../../screens/models/dto/validationError.dto'
import { ApplicationJsonFieldDto } from './application.json.dto'
import { DisplayMetadataDto } from './displayMetadata.dto'
import { ValueType } from '../../../../dataTypes/valueTypes/valueType.model'

export class PopulationOptionDto {
  @ApiPropertyOptional({ type: Boolean })
  isSelected?: boolean

  @ApiProperty({ type: ValueType })
  json!: ValueType

  @ApiPropertyOptional({ type: DisplayMetadataDto })
  displayMetadata?: DisplayMetadataDto
}

export class NotificationResponseDto {
  @ApiPropertyOptional({ type: () => ScreenDto })
  screen?: ScreenDto

  @ApiPropertyOptional({ type: [PopulationOptionDto] })
  populationOptions?: PopulationOptionDto[]

  @ApiPropertyOptional({ type: [ApplicationJsonFieldDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ApplicationJsonFieldDto)
  fields?: ApplicationJsonFieldDto[]

  @ApiPropertyOptional()
  operationSuccessful?: boolean

  @ApiPropertyOptional({ type: ValidationErrorDto })
  @Type(() => ValidationErrorDto)
  @IsOptional()
  @ValidateNested()
  screenError?: ValidationErrorDto
}
