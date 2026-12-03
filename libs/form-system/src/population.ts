import { AssetTypes, FieldTypesEnum } from './enums'

type PopulationField = {
  fieldType?: string | null
  fieldSettings?: {
    assetType?: string | null
    isDropdown?: boolean | null
  } | null
}

export function usesTransientPopulationOptions(
  field: PopulationField,
): boolean {
  return (
    field.fieldType === FieldTypesEnum.DROPDOWN_LIST ||
    (field.fieldType === FieldTypesEnum.ASSETS &&
      field.fieldSettings?.assetType === AssetTypes.REAL_ESTATE &&
      field.fieldSettings.isDropdown === true)
  )
}

export function hasNationalIdValue(
  value?: { nationalId?: string | null; name?: string | null } | null,
): boolean {
  return Boolean(value?.nationalId?.trim() || value?.name?.trim())
}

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
    case FieldTypesEnum.DROPDOWN_LIST:
      return true
    case FieldTypesEnum.ASSETS:
      return field.fieldSettings?.assetType === AssetTypes.REAL_ESTATE
    default:
      return false
  }
}
