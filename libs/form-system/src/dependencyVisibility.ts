import { ApplicantTypesEnum, FieldTypesEnum } from './enums'

interface Dependency {
  parentProp?: string | null
  childProps?: readonly (string | null)[] | null
  isSelected?: boolean | null
}

interface Field {
  id?: string | null
  fieldType?: string | null
  fieldSettings?: { isCheckboxGroup?: boolean | null } | null
  isHidden?: boolean | null
  isPartOfMultiset?: boolean | null
  values?:
    | readonly ({
        json?: {
          checkboxValue?: boolean | null
          label?: { is?: string | null } | null
        } | null
      } | null)[]
    | null
  list?:
    | readonly ({
        id?: string | null
        label?: { is?: string | null } | null
      } | null)[]
    | null
}

interface Screen {
  isMulti?: boolean | null
  fields?: readonly (Field | null)[] | null
}

export const isApplicantDependencyParent = (
  parentProp?: string | null,
): boolean =>
  !!parentProp && Object.values(ApplicantTypesEnum).includes(parentProp)

export const applyApplicantDependencySelections = <T extends Dependency>(
  dependencies: readonly T[],
  applicantTypes: readonly string[],
): T[] =>
  dependencies.map((dependency) =>
    isApplicantDependencyParent(dependency.parentProp)
      ? {
          ...dependency,
          isSelected: applicantTypes.some(
            (type) => type === dependency.parentProp,
          ),
        }
      : dependency,
  )

export const isDependencyTargetVisible = (
  parents: readonly Dependency[],
  isSelected: (dependency: Dependency) => boolean = (dependency) =>
    !!dependency.isSelected,
): boolean => {
  let hasApplicantParent = false
  let hasInputParent = false
  let applicantMatches = false
  let inputMatches = false
  for (const parent of parents) {
    if (isApplicantDependencyParent(parent.parentProp)) {
      hasApplicantParent = true
      applicantMatches ||= parent.isSelected === true
    } else {
      hasInputParent = true
      inputMatches ||= isSelected(parent)
    }
  }
  return (
    (!hasApplicantParent || applicantMatches) &&
    (!hasInputParent || inputMatches)
  )
}

export const isDependencyController = (
  field: Field,
  parentProp?: string | null,
) =>
  field.fieldType === FieldTypesEnum.CHECKBOX
    ? field.id === parentProp ||
      !!field.list?.some((option) => option?.id === parentProp)
    : (field.fieldType === FieldTypesEnum.RADIO_BUTTONS ||
        field.fieldType === FieldTypesEnum.DROPDOWN_LIST) &&
      !!field.list?.some((option) => option?.id === parentProp)

export const isDependencySelected = (
  field: Field,
  parentProp?: string | null,
  valueIndex?: number,
): boolean => {
  const values =
    valueIndex === undefined ? field.values : [field.values?.[valueIndex]]
  if (field.fieldType === FieldTypesEnum.CHECKBOX) {
    if (parentProp !== field.id) {
      if (!field.fieldSettings?.isCheckboxGroup) return false
      const optionIndex =
        field.list
          ?.filter((option) => option != null)
          .findIndex((option) => option.id === parentProp) ?? -1
      return (
        optionIndex >= 0 &&
        field.values?.[optionIndex]?.json?.checkboxValue === true
      )
    }
    if (field.fieldSettings?.isCheckboxGroup) {
      return (
        field.values?.some((value) => value?.json?.checkboxValue === true) ??
        false
      )
    }
    return values?.some((value) => value?.json?.checkboxValue === true) ?? false
  }
  const option = field.list?.find((item) => item?.id === parentProp)
  return (
    !!option?.label?.is &&
    (values?.some((value) => value?.json?.label?.is === option.label?.is) ??
      false)
  )
}

export const getHiddenMultisetFieldIds = (
  screen: Screen,
  dependencies: readonly (Dependency | null)[] | null | undefined,
  valueIndex: number,
): Set<string> => {
  const fields = (screen.fields ?? []).filter(
    (field): field is Field => !!field,
  )
  const hidden = new Set(
    fields.filter((field) => field.isHidden).map((field) => field.id ?? ''),
  )
  if (!screen.isMulti) return hidden

  let changed = true
  while (changed) {
    changed = false
    for (const field of fields) {
      if (!field.id || field.isPartOfMultiset === false || hidden.has(field.id))
        continue
      const parents = (dependencies ?? []).filter(
        (dependency): dependency is Dependency =>
          !!dependency?.childProps?.includes(field.id ?? ''),
      )
      if (parents.length === 0) continue

      const visible = isDependencyTargetVisible(parents, (dependency) => {
        const controller = fields.find((parent) =>
          isDependencyController(parent, dependency.parentProp),
        )
        if (!controller || controller.isPartOfMultiset === false) {
          return dependency.isSelected === true
        }
        return (
          !hidden.has(controller.id ?? '') &&
          isDependencySelected(controller, dependency.parentProp, valueIndex)
        )
      })
      if (!visible) {
        hidden.add(field.id)
        changed = true
      }
    }
  }
  return hidden
}
