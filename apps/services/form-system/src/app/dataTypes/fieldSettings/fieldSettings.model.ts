import {
  ListTypesEnum,
  AssetTypes,
  FamilyTypes,
} from '@island.is/form-system/enums'
import { ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator'
import { LanguageType } from '../languageType.model'

export class FieldSettings {
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  shouldPopulate?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  isReadonly?: boolean

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ApiPropertyOptional({ type: [String], nullable: true })
  inputFieldIds?: string[] | null

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  minValue?: number

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  maxValue?: number

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  isDecimal?: boolean

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  minLength?: number

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  maxLength?: number

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ type: Date, nullable: true })
  minDate?: string | null

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ type: Date, nullable: true })
  maxDate?: string | null

  @IsOptional()
  @IsInt()
  @ApiPropertyOptional({ type: Number })
  minDateDaysFromToday?: number

  @IsOptional()
  @IsInt()
  @ApiPropertyOptional({ type: Number })
  maxDateDaysFromToday?: number

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  minAmount?: number

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  maxAmount?: number

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ApiPropertyOptional({ type: [String], nullable: true })
  fieldsToSum?: string[] | null

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  year?: number

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  hasLink?: boolean

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  url?: string

  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  @ApiPropertyOptional({ type: LanguageType })
  buttonText?: LanguageType

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  isLarge?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean, default: false })
  isSingleColumn?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean, default: false })
  isCheckboxGroup?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean, default: false })
  requireAllCheckboxes?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  hasPropertyInput?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  hasPropertyList?: boolean

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ enum: ListTypesEnum })
  listType?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  fileTypes?: string

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  fileMaxSize?: number

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  maxFiles?: number

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  timeInterval?: string

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  zendeskIsCustomField?: boolean

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  zendeskCustomFieldId?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  applicantType?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ enum: AssetTypes })
  assetType?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ enum: FamilyTypes })
  familyType?: string

  @IsOptional()
  @ValidateNested()
  @Type(() => LanguageType)
  @ApiPropertyOptional({ type: LanguageType })
  subLabel?: LanguageType

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  isAddressRequired?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  isPhoneRequired?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  isEmailRequired?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  fetchEmailFromMyPages?: boolean

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  fetchBankAccountFromMyPages?: boolean

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  chargeItemCode?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  chargeItemName?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  chargeType?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  performingOrgID?: string

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional({ type: Number })
  priceAmount?: number

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  isDropdown?: boolean

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  paymentQuantityId?: string

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean })
  showAddress?: boolean

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  zendeskTicketFieldId?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  zendeskCustomObjectKey?: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ type: String })
  dataSourceUrl?: string
}
