import type { FormSystemField, FormSystemValueDto } from '@island.is/api/schema'

export const getCheckboxGroupValues = (
  field: FormSystemField,
): FormSystemValueDto[] =>
  (field.list ?? [])
    .filter((option) => option != null)
    .map((option, index) => {
      const saved = field.values?.[index]
      return {
        ...saved,
        order: index,
        json: {
          ...saved?.json,
          checkboxValue:
            saved?.json?.checkboxValue ?? option.isSelected ?? false,
          value: saved?.json?.value ?? option.value,
        },
      }
    })
