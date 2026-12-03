import { AssetTypes, FieldTypesEnum } from './enums'

type PopulationField = {
  fieldType?: string | null
  fieldSettings?: {
    assetType?: string | null
    isDropdown?: boolean | null
  } | null
}

export function isRealEstateField(field: PopulationField): boolean {
  return (
    field.fieldType === FieldTypesEnum.ASSETS &&
    field.fieldSettings?.assetType === AssetTypes.REAL_ESTATE
  )
}

export function usesTransientPopulationOptions(
  field: PopulationField,
): boolean {
  return (
    field.fieldType === FieldTypesEnum.DROPDOWN_LIST ||
    (isRealEstateField(field) && field.fieldSettings?.isDropdown === true)
  )
}

export function hasNationalIdValue(
  value?: { nationalId?: string | null; name?: string | null } | null,
): boolean {
  return Boolean(value?.nationalId?.trim() || value?.name?.trim())
}

export function hasRealEstateValue(
  value?: {
    propertyNumber?: string | null
    address?: string | null
    postalCode?: string | null
    municipality?: string | null
  } | null,
): boolean {
  return Boolean(
    value?.propertyNumber?.trim() ||
      value?.address?.trim() ||
      value?.postalCode?.trim() ||
      value?.municipality?.trim(),
  )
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
      return isRealEstateField(field)
    default:
      return false
  }
}
