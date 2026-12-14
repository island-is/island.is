import { ApiPropertyOptional } from '@nestjs/swagger'
import { LanguageType } from '../../../../dataTypes/languageType.model'

export class DisplayMetadataDto {
  @ApiPropertyOptional({ type: Boolean })
  isRequired?: boolean

  @ApiPropertyOptional({ type: LanguageType })
  label?: LanguageType

  @ApiPropertyOptional({ type: LanguageType })
  subLabel?: LanguageType

  @ApiPropertyOptional({ type: LanguageType })
  tooltip?: LanguageType
}
