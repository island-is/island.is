import { AssetTypes, FieldTypesEnum } from './enums'

type PopulationField = {
  fieldType?: string | null
  fieldSettings?: {
    assetType?: string | null
    isDropdown?: boolean | null
  } | null
}

export const getApplicationValueDisplayMetadata = <
  T extends { is?: string | null; en?: string | null },
>(
  fieldType: string | null | undefined,
  displayMetadata?: { label?: T | null } | null,
): { label: T } | undefined => {
  const label = displayMetadata?.label
  return (fieldType === FieldTypesEnum.CHECKBOX ||
    fieldType === FieldTypesEnum.FILE) &&
    label &&
    (label.is?.trim() || label.en?.trim())
    ? { label }
    : undefined
}

export function isRealEstateField(field: PopulationField): boolean {
  return (
    field.fieldType === FieldTypesEnum.ASSETS &&
    field.fieldSettings?.assetType === AssetTypes.REAL_ESTATE
  )
}

export function isVehicleField(field: PopulationField): boolean {
  return (
    field.fieldType === FieldTypesEnum.ASSETS &&
    field.fieldSettings?.assetType === AssetTypes.VEHICLE
  )
}

export function usesTransientPopulationOptions(
  field: PopulationField,
): boolean {
  return (
    supportsMultisetPopulation(field) ||
    ((isRealEstateField(field) || isVehicleField(field)) &&
      field.fieldSettings?.isDropdown === true)
  )
}

export function supportsMultisetPopulation(field: PopulationField): boolean {
  return (
    field.fieldType === FieldTypesEnum.DROPDOWN_LIST ||
    field.fieldType === FieldTypesEnum.RADIO_BUTTONS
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

export function hasVehicleValue(
  value?: {
    registrationNumber?: string | null
    model?: string | null
    color?: { is?: string | null; en?: string | null } | null
  } | null,
): boolean {
  return Boolean(
    value?.registrationNumber?.trim() ||
      value?.model?.trim() ||
      value?.color?.is?.trim() ||
      value?.color?.en?.trim(),
  )
}

export function hasCurrencyValue(
  value?: { iskNumber?: string | null } | null,
): boolean {
  return Boolean(value?.iskNumber?.trim())
}

export function hasEmailValue(
  value?: { email?: string | null } | null,
): boolean {
  return Boolean(value?.email?.trim())
}

export function hasPhoneNumberValue(
  value?: { phoneNumber?: string | null } | null,
): boolean {
  return Boolean(value?.phoneNumber?.trim())
}

export function hasNumberValue(
  value?: { number?: number | null } | null,
): boolean {
  return typeof value?.number === 'number' && Number.isFinite(value.number)
}

export function supportsPopulation(field: {
  fieldType?: string | null
  fieldSettings?: {
    assetType?: string | null
    isCheckboxGroup?: boolean | null
  } | null
}): boolean {
  switch (field.fieldType) {
    case FieldTypesEnum.CHECKBOX:
    case FieldTypesEnum.FILE:
    case FieldTypesEnum.NATIONAL_ID:
    case FieldTypesEnum.MESSAGE:
    case FieldTypesEnum.TEXTBOX:
    case FieldTypesEnum.ISK_NUMBERBOX:
    case FieldTypesEnum.EMAIL:
    case FieldTypesEnum.PHONE_NUMBER:
    case FieldTypesEnum.NUMBERBOX:
    case FieldTypesEnum.DROPDOWN_LIST:
    case FieldTypesEnum.RADIO_BUTTONS:
      return true
    case FieldTypesEnum.ASSETS:
      return isRealEstateField(field) || isVehicleField(field)
    default:
      return false
  }
}

export const supportsReadonlyPopulation = (
  fieldType?: string | null,
): boolean =>
  fieldType === FieldTypesEnum.NATIONAL_ID ||
  fieldType === FieldTypesEnum.EMAIL ||
  fieldType === FieldTypesEnum.PHONE_NUMBER ||
  fieldType === FieldTypesEnum.ISK_NUMBERBOX
