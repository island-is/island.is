import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { LanguageType } from '../../../../dataTypes/languageType.model'

export class DisplayMetadataDto {
  @ApiProperty({ enum: ['value', 'item'] })
  kind!: 'value' | 'item'

  @ApiPropertyOptional({ type: LanguageType })
  label?: LanguageType

  @ApiPropertyOptional({ type: LanguageType })
  subLabel?: LanguageType

  @ApiPropertyOptional({ type: LanguageType })
  tooltip?: LanguageType
}
