import {
  FieldTypesEnum,
  getHiddenMultisetFieldIds,
} from '@island.is/form-system/shared'
import { Dependency } from '../app/dataTypes/dependency.model'
import { FieldDto } from '../app/modules/fields/models/dto/field.dto'
import { ScreenDto } from '../app/modules/screens/models/dto/screen.dto'

interface ApplicationFieldGroup {
  number?: number
  fields: FieldDto[]
}

export const getApplicationFieldItems = (field: FieldDto): FieldDto[] => {
  if (
    field.fieldType === FieldTypesEnum.CHECKBOX &&
    field.fieldSettings?.isCheckboxGroup &&
    field.list?.length
  ) {
    return field.list.map((option, index) => ({
      ...field,
      name: option.label,
      isRequired: option.isRequired === true,
      fieldSettings: {
        ...field.fieldSettings,
        isCheckboxGroup: false,
        subLabel: option.subLabel,
      },
      values: [
        field.values?.[index] ?? {
          id: option.id,
          order: index,
          json: { checkboxValue: false },
        },
      ],
    }))
  }

  if (
    (field.fieldType !== FieldTypesEnum.CHECKBOX &&
      field.fieldType !== FieldTypesEnum.FILE) ||
    !field.values?.some((value) => value.displayMetadata != null)
  ) {
    return [field]
  }

  return field.values.map((value) => {
    const metadata = value.displayMetadata
    const label = metadata?.label
    return {
      ...field,
      isRequired:
        field.fieldType === FieldTypesEnum.CHECKBOX
          ? metadata?.isRequired === true
          : field.isRequired,
      name:
        label?.is?.trim() || label?.en?.trim()
          ? { is: label.is?.trim() ?? '', en: label.en?.trim() ?? '' }
          : field.name,
      fieldSettings: {
        ...field.fieldSettings,
        ...(metadata?.subLabel && { subLabel: metadata.subLabel }),
      },
      values: [value],
    }
  })
}

export const getApplicationFieldGroups = (
  screen: ScreenDto,
  dependencies?: Dependency[],
): ApplicationFieldGroup[] => {
  const fields = (screen.fields ?? []).filter((field) => !field.isHidden)
  const isRepeatedAnswer = (field: FieldDto) =>
    field.fieldType !== FieldTypesEnum.MESSAGE &&
    field.isPartOfMultiset !== false
  const firstRepeatedIndex = screen.isMulti
    ? fields.findIndex(isRepeatedAnswer)
    : -1
  if (firstRepeatedIndex === -1) return [{ fields }]

  const repeatedFields = fields.filter(isRepeatedAnswer)
  const itemCount = Math.max(
    1,
    ...repeatedFields.map((field) => field.values?.length ?? 0),
  )
  const groups: ApplicationFieldGroup[] = []
  const leadingFields = fields.slice(0, firstRepeatedIndex)
  if (leadingFields.length) groups.push({ fields: leadingFields })

  for (let index = 0; index < itemCount; index++) {
    const hiddenFields = getHiddenMultisetFieldIds(screen, dependencies, index)
    const groupFields = repeatedFields
      .filter((field) => !hiddenFields.has(field.id))
      .map((field) => ({
        ...field,
        values: field.values?.slice(index, index + 1),
      }))
    if (groupFields.length) {
      groups.push({
        number: itemCount > 1 ? index + 1 : undefined,
        fields: groupFields,
      })
    }
  }

  const trailingFields = fields
    .slice(firstRepeatedIndex)
    .filter((field) => !isRepeatedAnswer(field))
  if (trailingFields.length) groups.push({ fields: trailingFields })
  return groups
}
