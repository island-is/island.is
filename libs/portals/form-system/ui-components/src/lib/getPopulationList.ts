import type {
  FormSystemListItem,
  FormSystemPopulationOption,
} from '@island.is/api/schema'

export const getPopulationList = (
  options: FormSystemPopulationOption[],
): FormSystemListItem[] =>
  options.flatMap((option, index) => {
    const value = option.json?.value
    if (!value) return []
    return [
      {
        id: String(index),
        label: option.json?.label ??
          option.displayMetadata?.label ?? { is: value, en: value },
        value,
        isSelected: option.isSelected === true,
        tooltip: option.displayMetadata?.tooltip,
        subLabel: option.displayMetadata?.subLabel,
      },
    ]
  })
