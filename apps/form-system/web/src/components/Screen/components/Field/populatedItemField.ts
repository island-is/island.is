import { FormSystemField } from '@island.is/api/schema'

export function populatedItemField(
  field: FormSystemField,
  valueIndex: number,
): FormSystemField {
  const metadata = field.values?.[valueIndex]?.displayMetadata
  if (metadata?.kind !== 'item') return field

  return {
    ...field,
    name: { is: '', en: '', ...metadata.label },
    tooltip: metadata.tooltip ?? null,
    fieldSettings: {
      ...field.fieldSettings,
      subLabel: metadata.subLabel ?? null,
    },
  }
}
