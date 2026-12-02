import { AssetTypes, FieldTypesEnum } from './enums'

export function supportsPopulation(field: {
  fieldType?: string | null
  fieldSettings?: { assetType?: string | null } | null
}): boolean {
  switch (field.fieldType) {
    case FieldTypesEnum.FILE:
    case FieldTypesEnum.NATIONAL_ID:
    case FieldTypesEnum.CHECKBOX:
    case FieldTypesEnum.MESSAGE:
    case FieldTypesEnum.TEXTBOX:
      return true
    case FieldTypesEnum.ASSETS:
      return field.fieldSettings?.assetType === AssetTypes.REAL_ESTATE
    default:
      return false
  }
}
