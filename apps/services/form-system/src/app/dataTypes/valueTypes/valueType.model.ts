import { ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator'
import { LanguageType } from '../languageType.model'

class Month {
  @IsOptional()
  @ApiPropertyOptional({ type: Number })
  month?: number

  @IsOptional()
  @ApiPropertyOptional({ type: Number })
  amount?: number | null

  @IsOptional()
  @ApiPropertyOptional({ type: [Number] })
  days?: number[]
}

export class ValueType {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  text?: string

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  number?: number

  @IsOptional()
  @IsDate()
  @Transform(
    ({ value }) => {
      // Keep cleared values as null
      if (value === null || value === undefined || value === '') {
        return null
      }

      const d = new Date(value)
      // Treat unparseable values as null (optional: you can throw instead)
      if (isNaN(d.getTime())) {
        return null
      }

      return d
    },
    { toClassOnly: true },
  )
  @ApiPropertyOptional({ type: Date, nullable: true })
  date?: Date | null

  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  @ApiPropertyOptional({ type: LanguageType })
  label?: LanguageType

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  value?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  nationalId?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  name?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  maritalStatus?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  status?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  participantId?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  address?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  postalCode?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  municipality?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  jobTitle?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  altName?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  homestayNumber?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  propertyNumber?: string

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  totalDays?: number

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  totalAmount?: number

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  year?: number

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  isNullReport?: boolean

  @IsOptional()
  @ValidateNested()
  @Type(() => Month)
  @IsArray()
  @ApiPropertyOptional({ type: [Month], nullable: true })
  months?: Month[] | null

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  email?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  iskNumber?: string

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  checkboxValue?: boolean

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  phoneNumber?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  bankAccount?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  time?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  registrationNumber?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  model?: string

  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  @ApiPropertyOptional({ type: LanguageType })
  color?: LanguageType

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ApiPropertyOptional({ type: [String] })
  s3Key?: string[]

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  paymentCode?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  applicantType?: string

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  isLoggedInUser?: boolean
}
