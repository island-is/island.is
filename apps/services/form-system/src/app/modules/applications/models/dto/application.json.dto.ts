import { LanguageType } from '../../../../dataTypes/languageType.model'
import { ValueType } from '../../../../dataTypes/valueTypes/valueType.model'
import { DisplayMetadataDto } from './displayMetadata.dto'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsOptional,
  IsNumber,
  IsString,
  ValidateNested,
} from 'class-validator'

export class ApplicationJsonValueDto {
  @ApiProperty()
  @IsNumber()
  order!: number

  @ApiProperty({ type: ValueType })
  @ValidateNested()
  @Type(() => ValueType)
  json!: ValueType

  @ApiPropertyOptional({ type: DisplayMetadataDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => DisplayMetadataDto)
  displayMetadata?: DisplayMetadataDto
}

export class ApplicationJsonFieldSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isDecimal?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  applicantType?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assetType?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  familyType?: string
}

export class ApplicationJsonFieldDto {
  @ApiProperty()
  @IsString()
  identifier!: string

  @ApiProperty()
  @IsString()
  screenIdentifier!: string

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  screenTitle?: LanguageType

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  fieldTitle?: LanguageType

  @ApiProperty()
  @IsString()
  fieldType!: string

  @ApiPropertyOptional({ type: ApplicationJsonFieldSettingsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ApplicationJsonFieldSettingsDto)
  fieldSettings?: ApplicationJsonFieldSettingsDto

  @ApiProperty({ type: [ApplicationJsonValueDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ApplicationJsonValueDto)
  values!: ApplicationJsonValueDto[]
}

export class ApplicationJsonDto {
  @ApiProperty()
  @IsString()
  id!: string

  @ApiProperty()
  @IsString()
  organizationNationalId!: string

  @ApiProperty()
  @IsString()
  slug!: string

  @ApiPropertyOptional({ type: LanguageType })
  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  formName?: LanguageType

  @ApiProperty()
  @IsBoolean()
  isTest!: boolean

  @ApiProperty()
  @IsString()
  status!: string

  @ApiPropertyOptional({ type: Date, nullable: true })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  submittedAt?: Date | null

  @ApiProperty({ type: [ApplicationJsonFieldDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ApplicationJsonFieldDto)
  fields!: ApplicationJsonFieldDto[]
}
