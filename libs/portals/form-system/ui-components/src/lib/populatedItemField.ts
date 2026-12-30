import type { FormSystemField } from '@island.is/api/schema'

export function populatedItemField(
  field: FormSystemField,
  valueIndex: number,
): FormSystemField {
  const value = field.values?.[valueIndex]
  const metadata = value?.displayMetadata
  if (!metadata) return field

  const hasDisplayText = [
    metadata.label,
    metadata.subLabel,
    metadata.tooltip,
  ].some((text) => text?.is?.trim() || text?.en?.trim())
  if (!hasDisplayText) return field

  return {
    ...field,
    name:
      metadata.label?.is?.trim() || metadata.label?.en?.trim()
        ? { is: '', en: '', ...metadata.label }
        : field.name,
    tooltip: metadata.tooltip ?? field.tooltip ?? null,
    fieldSettings: {
      ...field.fieldSettings,
      subLabel: metadata.subLabel ?? null,
    },
  }
}
