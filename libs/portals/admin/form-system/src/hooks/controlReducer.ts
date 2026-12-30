import { UniqueIdentifier } from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import omit from 'lodash/omit'
import {
  FormSystemDependency,
  FormSystemRegistrationSlot,
  FormSystemField,
  FormSystemFieldSettings,
  FormSystemForm,
  FormSystemFormApplicant,
  FormSystemFormCertificationTypeDto,
  FormSystemLanguageType,
  FormSystemListItem,
  FormSystemScreen,
  FormSystemSection,
} from '@island.is/api/schema'
import {
  FamilyTypes,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/enums'
import {
  removeAllDependencies,
  removeParentDependency,
} from '../lib/utils/dependencyHelper'
import { FILE_TYPE_MAP } from '../lib/utils/fileTypes'
import { ActiveItem } from '../lib/utils/interfaces'
import { removeTypename } from '../lib/utils/removeTypename'
import { hasZendeskMappings } from '../lib/utils/submissionService'

// TODO
// This is a very long reducer that is handling many responsibilities making it difficult to read and maintain. You can simplify it by splitting it into smaller more focused reducers.
// For example create sepeare reducers for
// ActiveItem
// Screen
// Field
// Section
// Dnd
// Form-level settings (form-wide settings like setting form name, validation and certification etc)
// InputSettings (field-specific settings like for file upload, add list item etc)

// And then combine into a main reducer that could be called "controlReducer"

type ActiveItemActions =
  | { type: 'SET_ACTIVE_ITEM'; payload: { activeItem: ActiveItem } }
  | {
      type: 'SET_ACTIVE_LIST_ITEM'
      payload: { listItem: FormSystemListItem | null }
    }

type ScreenActions =
  | {
      type: 'ADD_SCREEN'
      payload: { screen: FormSystemScreen; isApplicant?: boolean }
    }
  | { type: 'REMOVE_SCREEN'; payload: { id: string; skipActiveItem?: boolean } }

type FieldActions =
  | {
      type: 'ADD_FIELD'
      payload: { field: FormSystemField; skipActiveItem?: boolean }
    }
  | {
      type: 'REMOVE_FIELD'
      payload: {
        id: string
        skipActiveItem?: boolean
        update?: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'CHANGE_FIELD_TYPE'
      payload: {
        newValue: string
        fieldSettings: FormSystemFieldSettings
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'ADD_PAYMENT_FIELD'
      payload: {
        field: FormSystemField
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'CHANGE_FIELD_TEXT'
      payload: {
        property: 'informationText' | 'tooltip' | 'subLabel'
        fieldId?: string
        lang: 'en' | 'is'
        newValue: string
      }
    }
  | {
      type: 'CHANGE_IS_REQUIRED'
      payload: { update: (updatedActiveItem?: ActiveItem) => void }
    }
  | {
      type: 'CHANGE_IS_PART_OF_MULTI'
      payload: { update: (updatedActiveItem?: ActiveItem) => void }
    }

type SectionActions =
  | { type: 'ADD_SECTION'; payload: { section: FormSystemSection } }
  | { type: 'REMOVE_SECTION'; payload: { id: string } }

type DndActions =
  | {
      type: 'SECTION_OVER_SECTION'
      payload: { activeId: UniqueIdentifier; overId: UniqueIdentifier }
    }
  | {
      type: 'SCREEN_OVER_SECTION'
      payload: { activeId: UniqueIdentifier; overId: UniqueIdentifier }
    }
  | {
      type: 'SCREEN_OVER_SCREEN'
      payload: { activeId: UniqueIdentifier; overId: UniqueIdentifier }
    }
  | {
      type: 'FIELD_OVER_SCREEN'
      payload: { activeId: UniqueIdentifier; overId: UniqueIdentifier }
    }
  | {
      type: 'FIELD_OVER_FIELD'
      payload: { activeId: UniqueIdentifier; overId: UniqueIdentifier }
    }
  | {
      type: 'LIST_ITEM_OVER_LIST_ITEM'
      payload: { activeId: UniqueIdentifier; overId: UniqueIdentifier }
    }
  | {
      type: 'REMOVE_DEPENDENCIES'
      payload: {
        activeId: UniqueIdentifier
        update: (updatedForm: FormSystemForm) => void
      }
    }
  | {
      type: 'REMOVE_LIST_DEPENDENCIES'
      payload: {
        field: FormSystemField
        update: (updatedForm: FormSystemForm) => void
      }
    }
  | {
      type: 'SET_FORM'
      payload: {
        form: FormSystemForm
      }
    }

type ChangeActions =
  | {
      type: 'CHANGE_APPLICANT_NAME'
      payload: { lang: 'en' | 'is'; newValue: string; id: string }
    }
  | { type: 'CHANGE_NAME'; payload: { lang: 'en' | 'is'; newValue: string } }
  | { type: 'CHANGE_IDENTIFIER'; payload: { newValue: string } }
  | {
      type: 'CHANGE_FORM_NAME'
      payload: { lang: 'en' | 'is'; newValue: string }
    }
  | {
      type: 'CHANGE_ORGANIZATION_DISPLAY_NAME'
      payload: { lang: 'en' | 'is'; newValue: string }
    }
  | {
      type: 'CHANGE_ORGANIZATION_NATIONAL_ID'
      payload: { newValue: string }
    }
  | {
      type: 'CHANGE_SLUG'
      payload: { newValue: string }
    }
  | { type: 'CHANGE_DRAFT_DAYS_TO_LIVE'; payload: { value: number } }
  | { type: 'CHANGE_SUBMISSION_DAYS_TO_LIVE'; payload: { value: number } }
  | {
      type: 'CHANGE_INVALIDATION_DATE'
      payload: { value: Date | null }
    }
  | {
      type: 'CHANGE_ALLOW_PROCEED_ON_VALIDATION_FAIL'
      payload: { value: boolean; update: (updatedForm: FormSystemForm) => void }
    }
  | {
      type: 'CHANGE_IS_INACCESSIBLE'
      payload: { value: boolean; update: (updatedForm: FormSystemForm) => void }
    }
  | {
      type: 'TOGGLE_VALIDATE_ELIGIBILITY'
      payload: {
        checked: boolean
        update: (updatedForm: FormSystemForm) => void
      }
    }
  | {
      type: 'CHANGE_HAS_SUMMARY_SCREEN'
      payload: { value: boolean; update: (updatedForm: FormSystemForm) => void }
    }
  | {
      type: 'CHANGE_HAS_PAYMENT'
      payload: { value: boolean; update: (updatedForm: FormSystemForm) => void }
    }
  | {
      type: 'CHANGE_ENABLE_APPLICATION_PDF_DOWNLOAD'
      payload: { value: boolean; update: (updatedForm: FormSystemForm) => void }
    }
  | { type: 'CHANGE_FORM_SETTINGS'; payload: { newForm: FormSystemForm } }
  | {
      type: 'TOGGLE_DEPENDENCY'
      payload: {
        activeId: string
        itemId: string
        update: (updatedForm: FormSystemForm) => void
      }
    }
  | {
      type: 'TOGGLE_IS_MULTI'
      payload: {
        checked: boolean
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'CHANGE_MULTI_MAX'
      payload: {
        value: number
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'TOGGLE_SHOULD_VALIDATE'
      payload: {
        checked: boolean
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'SET_SCREEN_INPUT_FIELD_IDS'
      payload: {
        value: string[]
      }
    }
  | {
      type: 'CHANGE_CERTIFICATION'
      payload: {
        certificate: FormSystemFormCertificationTypeDto
        checked: boolean
      }
    }
  | {
      type: 'CHANGE_SUBMISSION_URL'
      payload: {
        value: string
      }
    }
  | {
      type: 'CHANGE_ORGANIZATION_ZENDESK_INSTANCE'
      payload: {
        zendeskInstance: string
        zendeskBrandId: string
        organizationId?: string
      }
    }
  | {
      type: 'CHANGE_ZENDESK_INTERNAL'
      payload: {
        value: boolean
      }
    }
  | {
      type: 'UPDATE_APPLICANT_TYPES'
      payload: { newValue: FormSystemFormApplicant[] }
    }

type InputSettingsActions =
  | {
      type: 'SET_MESSAGE_WITH_LINK_SETTINGS'
      payload: {
        property: 'buttonText' | 'url' | 'hasLink'
        value?: string
        checked?: boolean
        lang?: 'is' | 'en'
        update?: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'SET_FILE_UPLOAD_SETTINGS'
      payload: {
        property: 'isMulti' | 'fileMaxSize' | 'maxFiles' | 'fileTypes'
        checked?: boolean
        value?: string | number
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'SET_FIELD_SETTINGS'
      payload: {
        property:
          | 'isLarge'
          | 'fetchBankAccountFromMyPages'
          | 'isSingleColumn'
          | 'isCheckboxGroup'
          | 'isReadonly'
        value: boolean
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'SET_APPLICANT_FIELD_SETTINGS'
      payload: {
        field: FormSystemField
        property:
          | 'isAddressRequired'
          | 'isPhoneRequired'
          | 'isEmailRequired'
          | 'fetchEmailFromMyPages'
        value: boolean
      }
    }
  | {
      type: 'SET_ZENDESK_FIELD_SETTINGS'
      payload: {
        property: 'zendeskIsCustomField' | 'zendeskCustomFieldId'
        value: boolean | string
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'SET_LIST_ITEM_SELECTED'
      payload: {
        id: UniqueIdentifier
      }
    }
  | {
      type: 'REMOVE_LIST_ITEM'
      payload: {
        id: UniqueIdentifier
      }
    }
  | {
      type: 'CHANGE_LIST_ITEM'
      payload:
        | {
            property: 'label' | 'tooltip' | 'subLabel'
            lang: 'is' | 'en'
            value: string
            id: UniqueIdentifier
            fieldId?: string
          }
        | {
            property: 'value'
            value: string
            id: UniqueIdentifier
            fieldId?: string
          }
        | {
            property: 'isRequired'
            value: boolean
            id: UniqueIdentifier
            fieldId: string
          }
    }
  | { type: 'ADD_LIST_ITEM'; payload: { newListItem: FormSystemListItem } }
  | {
      type: 'SET_LIST_ITEMS'
      payload: { listItems: FormSystemListItem[] }
    }
  | {
      type: 'SET_FIELD_REGISTRATION_SLOTS'
      payload: {
        fieldId: string
        registrationSlots: FormSystemRegistrationSlot[]
      }
    }
  | {
      type: 'CLEAR_FIELD_POPULATION'
      payload: { update: (updatedActiveItem?: ActiveItem) => void }
    }
  | {
      type: 'SET_LIST_TYPE'
      payload: {
        listType: string
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'SET_COMPLETED_TITLE'
      payload: {
        lang: 'is' | 'en'
        newValue: string
      }
    }
  | {
      type: 'SET_COMPLETED_CONFIRMATION_HEADER'
      payload: {
        lang: 'is' | 'en'
        newValue: string
      }
    }
  | {
      type: 'SET_COMPLETED_TEXT'
      payload: {
        lang: 'is' | 'en'
        newValue: string
      }
    }
  | {
      type: 'SET_COMPLETED_ADDITIONAL_INFO'
      payload: {
        newValue: FormSystemLanguageType[]
        update: (updatedForm: FormSystemForm) => void
      }
    }
  | {
      type: 'SET_ADDITIONAL_PREMISES'
      payload: {
        newValue: {
          title: FormSystemLanguageType
          description: FormSystemLanguageType
        }[]
        update?: (updatedForm: FormSystemForm) => void
      }
    }
  | {
      type: 'SET_ANY_FIELD_SETTING'
      payload: {
        property: string
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        value: any
        update?: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'SET_PAYMENT_SETTINGS'
      payload: {
        field: FormSystemField
        chargeItemCode?: string
        chargeItemName?: string
        chargeType?: string
        performingOrgID?: string
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }
  | {
      type: 'SET_PAYMENT_QUANTITY_SETTINGS'
      payload: {
        paymentField: FormSystemField
        paymentQuantityId: string
        update: (updatedActiveItem?: ActiveItem) => void
      }
    }

export type ControlAction =
  | ActiveItemActions
  | ScreenActions
  | FieldActions
  | SectionActions
  | DndActions
  | ChangeActions
  | InputSettingsActions

export interface ControlState {
  activeItem: ActiveItem
  activeListItem: FormSystemListItem | null
  form: FormSystemForm
  organizationNationalId: string | null
  isReadOnly: boolean
}

const removeCurrencyFieldFromSums = (
  fields: FormSystemForm['fields'],
  fieldId: string,
): NonNullable<FormSystemForm['fields']> | undefined =>
  fields?.map((field) => {
    if (
      field?.fieldType !== FieldTypesEnum.ISK_SUMBOX ||
      !field.fieldSettings?.fieldsToSum?.includes(fieldId)
    ) {
      return field
    }

    return {
      ...field,
      fieldSettings: {
        ...field.fieldSettings,
        fieldsToSum: field.fieldSettings.fieldsToSum.filter(
          (id) => id !== fieldId,
        ),
      },
    }
  })

export const controlReducer = (
  state: ControlState,
  action: ControlAction,
): ControlState => {
  const { form, activeItem } = state
  const { sections, screens, fields } = form
  switch (action.type) {
    case 'SET_ACTIVE_ITEM':
      return {
        ...state,
        activeItem: action.payload.activeItem,
      }
    case 'SET_ACTIVE_LIST_ITEM': {
      return {
        ...state,
        activeListItem: action.payload.listItem,
      }
    }
    // Sections
    case 'ADD_SECTION': {
      const updatedSections = [...(sections ?? [])]
      const summaryIndex = updatedSections.findIndex(
        (section) => section?.sectionType === SectionTypes.SUMMARY,
      )
      const insertionIndex =
        summaryIndex === -1 ? updatedSections.length : summaryIndex
      const newSection = {
        ...action.payload.section,
        displayOrder: insertionIndex,
        sectionType: SectionTypes.INPUT,
      }
      updatedSections.splice(insertionIndex, 0, newSection)
      return {
        ...state,
        activeItem: {
          type: 'Section',
          data: newSection,
        },
        form: {
          ...form,
          sections: updatedSections.map((section, displayOrder) =>
            section ? { ...section, displayOrder } : section,
          ),
        },
      }
    }
    case 'REMOVE_SECTION': {
      const oldSections = state.form.sections ?? []
      const removedIndex = oldSections.findIndex(
        (section) => section?.id === action.payload.id,
      )
      const newSections = oldSections.filter(
        (section) => section?.id !== action.payload.id,
      )
      const isInput = (section: typeof oldSections[number]) =>
        section?.sectionType === SectionTypes.INPUT
      const previousInput = oldSections
        .slice(0, removedIndex)
        .filter(isInput)
        .at(-1)
      const nextInput = oldSections.slice(removedIndex + 1).find(isInput)
      const newActiveSection = previousInput ?? nextInput ?? undefined
      return {
        ...state,
        activeItem: {
          type: 'Section',
          data: newActiveSection ?? undefined,
        },
        form: {
          ...form,
          sections: newSections,
        },
      }
    }

    // Screens
    case 'ADD_SCREEN': {
      if (action.payload.isApplicant) {
        return {
          ...state,
          form: {
            ...form,
            screens: [...(screens || []), action.payload.screen],
          },
        }
      }
      return {
        ...state,
        activeItem: {
          type: 'Screen',
          data: action.payload.screen,
        },
        form: {
          ...form,
          screens: [...(screens || []), action.payload.screen],
        },
      }
    }
    case 'REMOVE_SCREEN': {
      const newScreens = state.form.screens?.filter(
        (screen) => screen?.id !== action.payload.id,
      )
      if (action.payload.skipActiveItem) {
        return {
          ...state,
          form: {
            ...form,
            screens: newScreens,
          },
        }
      }
      const currentItem = state.activeItem.data as FormSystemScreen
      const newActiveItem = state.form.sections?.find(
        (section) => section?.id === currentItem.sectionId,
      )
      return {
        ...state,
        activeItem: {
          type: 'Section',
          data: newActiveItem,
        },
        form: {
          ...form,
          screens: newScreens,
        },
      }
    }

    // Fields
    case 'ADD_FIELD': {
      if (action.payload.skipActiveItem) {
        return {
          ...state,
          form: {
            ...form,
            fields: [...(fields || []), action.payload.field],
          },
        }
      }
      return {
        ...state,
        activeItem: {
          type: 'Field',
          data: action.payload.field,
        },
        form: {
          ...form,
          fields: [...(fields || []), action.payload.field],
        },
      }
    }
    case 'REMOVE_FIELD': {
      let newFields = state.form.fields?.filter(
        (field) => field?.id !== action.payload.id,
      )
      const removedField = state.form.fields?.find(
        (field) => field?.id === action.payload.id,
      )
      if (removedField?.fieldType === FieldTypesEnum.ISK_NUMBERBOX) {
        const fieldsBeforeCleanup = newFields
        newFields = removeCurrencyFieldFromSums(newFields, removedField.id)
        newFields?.forEach((field, index) => {
          if (field && field !== fieldsBeforeCleanup?.[index]) {
            action.payload.update?.({ type: 'Field', data: field })
          }
        })
      }
      if (removedField?.fieldType === FieldTypesEnum.PAYMENT_QUANTITY) {
        newFields = newFields?.map((field) => {
          if (
            field?.fieldType === FieldTypesEnum.PAYMENT &&
            field.fieldSettings?.paymentQuantityId === removedField.id
          ) {
            return {
              ...field,
              fieldSettings: {
                ...field.fieldSettings,
                paymentQuantityId: undefined,
              },
            }
          }
          return field
        })
      }
      if (action.payload.skipActiveItem) {
        const updatedActiveField =
          activeItem.type === 'Field'
            ? newFields?.find((field) => field?.id === activeItem.data?.id)
            : undefined
        return {
          ...state,
          activeItem: updatedActiveField
            ? { ...activeItem, data: updatedActiveField }
            : activeItem,
          form: {
            ...form,
            fields: newFields,
            dependencies:
              removedField?.fieldType === FieldTypesEnum.APPLICANT
                ? form.dependencies?.filter(
                    (dependency) =>
                      dependency?.parentProp !==
                      removedField.fieldSettings?.applicantType,
                  )
                : form.dependencies,
          },
        }
      }
      const currentItem = state.activeItem.data as FormSystemField
      const newActiveItem = state.form.screens?.find(
        (screen) => screen?.id === currentItem.screenId,
      )
      return {
        ...state,
        activeItem: {
          type: 'Screen',
          data: newActiveItem,
        },
        form: {
          ...form,
          dependencies: removeAllDependencies(
            (form?.dependencies ?? []).filter(
              (dep): dep is FormSystemDependency => dep != null,
            ),
            currentItem,
          ),
          fields: newFields,
        },
      }
    }
    case 'CHANGE_FIELD_TYPE': {
      const { newValue, fieldSettings, update } = action.payload
      const currentData = activeItem.data as FormSystemField
      const isListType =
        newValue === FieldTypesEnum.DROPDOWN_LIST ||
        newValue === FieldTypesEnum.RADIO_BUTTONS
      const newActive = {
        ...activeItem,
        data: {
          ...currentData,
          fieldType: newValue,
          isPartOfMultiset: false,
          fieldSettings: removeTypename(fieldSettings),
          list:
            isListType && currentData.fieldType !== FieldTypesEnum.CHECKBOX
              ? currentData.list
              : [],
        },
      }
      let newFields = fields?.map((field) =>
        field?.id === currentData?.id ? newActive.data : field,
      )

      if (currentData.fieldType === FieldTypesEnum.PAYMENT_QUANTITY) {
        newFields = newFields?.map((field) => {
          if (
            field?.fieldType === FieldTypesEnum.PAYMENT &&
            field.fieldSettings?.paymentQuantityId === currentData.id
          ) {
            return {
              ...field,
              fieldSettings: {
                ...field.fieldSettings,
                paymentQuantityId: undefined,
              },
            }
          }
          return field
        })
      }

      if (
        currentData.fieldType === FieldTypesEnum.ISK_NUMBERBOX &&
        newValue !== FieldTypesEnum.ISK_NUMBERBOX
      ) {
        const fieldsBeforeCleanup = newFields
        newFields = removeCurrencyFieldFromSums(newFields, currentData.id)
        newFields?.forEach((field, index) => {
          if (field && field !== fieldsBeforeCleanup?.[index]) {
            update({ type: 'Field', data: field })
          }
        })
      }

      update(newActive)
      return {
        ...state,
        activeItem: newActive,
        form: {
          ...form,
          dependencies: removeParentDependency(
            (form?.dependencies ?? []).filter(
              (dep) => dep !== null && dep !== undefined,
            ) as FormSystemDependency[],
            currentData,
          ),
          fields: newFields,
        },
      }
    }
    case 'CHANGE_FIELD_TEXT': {
      const { property, lang, newValue, fieldId } = action.payload
      const currentData = fieldId
        ? fields?.find((field) => field?.id === fieldId)
        : (activeItem.data as FormSystemField)
      if (!currentData) {
        throw new Error(`Cannot update text for missing field '${fieldId}'`)
      }
      const text =
        property === 'subLabel'
          ? currentData.fieldSettings?.subLabel
          : currentData[property]
      const updatedText = { ...text, [lang]: newValue }
      const newActive = {
        ...activeItem,
        data: {
          ...currentData,
          ...(property === 'subLabel'
            ? {
                fieldSettings: {
                  ...currentData.fieldSettings,
                  subLabel: updatedText,
                },
              }
            : { [property]: updatedText }),
        },
      }
      return {
        ...state,
        activeItem:
          fieldId && activeItem.data?.id !== fieldId ? activeItem : newActive,
        form: {
          ...form,
          fields: fields?.map((i) =>
            i?.id === currentData?.id ? newActive.data : i,
          ),
        },
      }
    }

    case 'CHANGE_IS_REQUIRED': {
      const currentData = activeItem.data as FormSystemField
      const newActive = {
        ...activeItem,
        data: {
          ...currentData,
          isRequired: !currentData?.isRequired,
        },
      }
      action.payload.update(newActive)
      return {
        ...state,
        activeItem: newActive,
        form: {
          ...form,
          fields: fields?.map((i) =>
            i?.id === currentData?.id ? newActive.data : i,
          ),
        },
      }
    }

    case 'CHANGE_IS_PART_OF_MULTI': {
      const currentData = activeItem.data as FormSystemField
      const newActive = {
        ...activeItem,
        data: {
          ...currentData,
          isPartOfMultiset:
            currentData.fieldType === FieldTypesEnum.FAMILY &&
            currentData.fieldSettings?.familyType === FamilyTypes.CHILD
              ? false
              : !currentData?.isPartOfMultiset,
        },
      }
      action.payload.update(newActive)
      return {
        ...state,
        activeItem: newActive,
        form: {
          ...form,
          fields: fields?.map((i) =>
            i?.id === currentData?.id ? newActive.data : i,
          ),
        },
      }
    }

    // Change
    case 'CHANGE_APPLICANT_NAME': {
      const { lang, newValue, id } = action.payload
      const nextFields = (state.form.fields ?? [])
        .filter((f): f is FormSystemField => !!f && typeof f.id === 'string')
        .map((f) =>
          f.id === id
            ? {
                ...f,
                name: {
                  ...(f.name ?? {}),
                  [lang]: newValue,
                },
              }
            : f,
        )

      return {
        ...state,
        form: {
          ...state.form,
          fields: nextFields,
        },
      }
    }

    case 'CHANGE_IDENTIFIER': {
      if (
        !activeItem.data ||
        (activeItem.type !== 'Screen' && activeItem.type !== 'Field')
      ) {
        return state
      }
      if (activeItem.type === 'Screen') {
        const newData = {
          ...(activeItem.data as FormSystemScreen),
          identifier: action.payload.newValue,
        }
        return {
          ...state,
          activeItem: { ...activeItem, data: newData },
          form: {
            ...form,
            screens: screens?.map((screen) =>
              screen?.id === newData.id ? newData : screen,
            ),
          },
        }
      }
      const newData = {
        ...(activeItem.data as FormSystemField),
        identifier: action.payload.newValue,
      }
      return {
        ...state,
        activeItem: { ...activeItem, data: newData },
        form: {
          ...form,
          fields: fields?.map((field) =>
            field?.id === newData.id ? newData : field,
          ),
        },
      }
    }
    case 'CHANGE_NAME': {
      const { lang, newValue } = action.payload
      let newData
      if (activeItem.type === 'Section') {
        newData = {
          ...(activeItem.data as FormSystemSection),
          name: {
            ...(activeItem.data as FormSystemSection).name,
            [lang]: newValue,
          },
        }
      } else if (activeItem.type === 'Screen') {
        newData = {
          ...(activeItem.data as FormSystemScreen),
          name: {
            ...(activeItem.data as FormSystemScreen).name,
            [lang]: newValue,
          },
        }
      } else if (activeItem.type === 'Field') {
        newData = {
          ...(activeItem.data as FormSystemField),
          name: {
            ...(activeItem.data as FormSystemField).name,
            [lang]: newValue,
          },
        }
      } else {
        newData = activeItem.data
      }
      const newActive = {
        ...activeItem,
        data: newData,
      }
      const { type } = activeItem
      let updatedList
      if (type === 'Section') {
        updatedList = sections?.map((s) =>
          s?.id === activeItem.data?.id ? newActive.data : s,
        )
      } else if (type === 'Screen') {
        updatedList = screens?.map((g) =>
          g?.id === activeItem.data?.id ? newActive.data : g,
        )
      } else if (type === 'Field') {
        updatedList = fields?.map((i) =>
          i?.id === activeItem.data?.id ? newActive.data : i,
        )
      }
      return {
        ...state,
        activeItem: newActive,
        form: {
          ...form,
          sections:
            type === 'Section'
              ? (updatedList as FormSystemSection[])
              : form.sections,
          screens:
            type === 'Screen'
              ? (updatedList as FormSystemScreen[])
              : form.screens,
          fields:
            type === 'Field' ? (updatedList as FormSystemField[]) : form.fields,
        },
      }
    }
    case 'CHANGE_FORM_NAME': {
      const { lang, newValue } = action.payload
      return {
        ...state,
        form: {
          ...form,
          name: {
            ...form.name,
            [lang]: newValue,
          },
        },
      }
    }
    case 'CHANGE_ORGANIZATION_DISPLAY_NAME': {
      const { lang, newValue } = action.payload
      return {
        ...state,
        form: {
          ...form,
          organizationDisplayName: {
            ...form.organizationDisplayName,
            [lang]: newValue,
          },
        },
      }
    }
    case 'CHANGE_ORGANIZATION_NATIONAL_ID': {
      return {
        ...state,
        organizationNationalId: action.payload.newValue,
      }
    }
    case 'CHANGE_SLUG': {
      return {
        ...state,
        form: {
          ...form,
          slug: action.payload.newValue,
        },
      }
    }
    case 'CHANGE_DRAFT_DAYS_TO_LIVE': {
      return {
        ...state,
        form: {
          ...form,
          draftDaysToLive: action.payload.value,
        },
      }
    }
    case 'CHANGE_SUBMISSION_DAYS_TO_LIVE': {
      return {
        ...state,
        form: {
          ...form,
          submissionDaysToLive: action.payload.value,
        },
      }
    }
    case 'CHANGE_INVALIDATION_DATE': {
      return {
        ...state,
        form: {
          ...form,
          invalidationDate: action.payload.value,
        },
      }
    }
    case 'CHANGE_FORM_SETTINGS': {
      return {
        ...state,
        form: action.payload.newForm,
      }
    }
    case 'CHANGE_ALLOW_PROCEED_ON_VALIDATION_FAIL': {
      const updatedState = {
        ...state,
        form: {
          ...form,
          allowProceedOnValidationFail: action.payload.value,
        },
      }
      action.payload.update({ ...updatedState.form })
      return updatedState
    }
    case 'CHANGE_IS_INACCESSIBLE': {
      const updatedState = {
        ...state,
        form: {
          ...form,
          isInaccessible: action.payload.value,
        },
      }
      action.payload.update({ ...updatedState.form })
      return updatedState
    }
    case 'TOGGLE_VALIDATE_ELIGIBILITY': {
      const updatedState = {
        ...state,
        form: {
          ...form,
          validateEligibility: action.payload.checked,
        },
      }
      action.payload.update({ ...updatedState.form })
      return updatedState
    }
    case 'CHANGE_HAS_SUMMARY_SCREEN': {
      const updatedState = {
        ...state,
        form: {
          ...form,
          hasSummaryScreen: action.payload.value,
        },
      }
      action.payload.update({ ...updatedState.form })
      return updatedState
    }
    case 'CHANGE_HAS_PAYMENT': {
      const updatedState = {
        ...state,
        form: {
          ...form,
          hasPayment: action.payload.value,
        },
      }
      action.payload.update({ ...updatedState.form })
      return updatedState
    }
    case 'CHANGE_ENABLE_APPLICATION_PDF_DOWNLOAD': {
      const updatedState = {
        ...state,
        form: {
          ...form,
          enableApplicationPdfDownload: action.payload.value,
        },
      }
      action.payload.update({ ...updatedState.form })
      return updatedState
    }
    case 'CHANGE_SUBMISSION_URL': {
      const nextUrl = action.payload.value
      const switchingToZendesk =
        nextUrl === 'zendesk' && form.submissionServiceUrl !== 'zendesk'
      const clearZendeskMappings =
        nextUrl.trim() && nextUrl !== 'zendesk' && hasZendeskMappings(form)

      // Only force these flags when switching to Zendesk
      const nextFields =
        nextUrl === 'zendesk'
          ? (fields ?? []).map((field) => {
              if (!field) return field
              const updatedField =
                switchingToZendesk && field.fieldSettings
                  ? {
                      ...field,
                      fieldSettings: omit(field.fieldSettings, [
                        'shouldPopulate',
                        'inputFieldIds',
                        'isReadonly',
                      ]),
                    }
                  : field
              if (field.fieldType !== 'APPLICANT') return updatedField

              const fs = updatedField.fieldSettings as
                | Record<string, unknown>
                | null
                | undefined

              // “has keys then set both to true” => require both to be present (not null/undefined)
              const hasPhone = fs?.['isPhoneRequired'] != null
              const hasEmail = fs?.['isEmailRequired'] != null
              if (!hasPhone || !hasEmail) return updatedField

              return {
                ...updatedField,
                fieldSettings: {
                  ...(updatedField.fieldSettings ?? {}),
                  isEmailRequired: true,
                },
              }
            })
          : clearZendeskMappings
          ? fields?.map((field) =>
              field?.fieldSettings
                ? {
                    ...field,
                    fieldSettings: omit(field.fieldSettings, [
                      'zendeskIsCustomField',
                      'zendeskCustomFieldId',
                    ]),
                  }
                : field,
            )
          : fields
      const nextScreens = switchingToZendesk
        ? screens?.map((screen) =>
            screen
              ? { ...screen, shouldValidate: false, inputFieldIds: [] }
              : screen,
          )
        : screens

      const updatedState = {
        ...state,
        activeItem:
          activeItem.type === 'Field' && nextFields !== fields
            ? {
                ...activeItem,
                data:
                  nextFields?.find(
                    (field) => field?.id === activeItem.data?.id,
                  ) ?? activeItem.data,
              }
            : activeItem.type === 'Screen' && nextScreens !== screens
            ? {
                ...activeItem,
                data:
                  nextScreens?.find(
                    (screen) => screen?.id === activeItem.data?.id,
                  ) ?? activeItem.data,
              }
            : activeItem,
        form: {
          ...form,
          submissionServiceUrl: nextUrl,
          fields: nextFields,
          screens: nextScreens,
          validateEligibility: switchingToZendesk
            ? false
            : form.validateEligibility,
        },
      }
      return updatedState
    }
    case 'CHANGE_ORGANIZATION_ZENDESK_INSTANCE': {
      const { zendeskInstance, zendeskBrandId } = action.payload
      const updatedState = {
        ...state,
        form: {
          ...form,
          organizationZendeskInstance: {
            zendeskInstance,
            zendeskBrandId,
          },
        },
      }
      return updatedState
    }
    case 'CHANGE_ZENDESK_INTERNAL': {
      const updatedState = {
        ...state,
        form: {
          ...form,
          zendeskInternal: action.payload.value,
        },
      }
      return updatedState
    }
    case 'UPDATE_APPLICANT_TYPES': {
      return {
        ...state,
        form: {
          ...form,
          applicantTypes: action.payload.newValue,
        },
      }
    }

    // Check whether dependencies has a dependency object with activeId in parentProp
    // If it does, check if the childProps array contains the itemId
    // If it does, remove it, if it doesn't, add it
    // If parent exists and child doesn't, add it
    // If parent exists and child exists, remove it from the array and also remove the dependency object if the array is empty
    case 'TOGGLE_DEPENDENCY': {
      const { activeId, itemId, update } = action.payload

      let updatedDependencies = form.dependencies ?? []

      const fields = form.fields ?? []

      const selectedField = fields.find((field) => field?.id === itemId)

      const idsToToggle = [itemId]

      if (
        selectedField?.fieldType === FieldTypesEnum.PAYMENT &&
        selectedField.fieldSettings?.paymentQuantityId
      ) {
        idsToToggle.push(selectedField.fieldSettings.paymentQuantityId)
      }

      const toggleChildForParent = (
        dependencies: typeof updatedDependencies,
        parentId: string,
        childId: string,
      ) => {
        const parentDependency = dependencies.find(
          (dep) => dep?.parentProp === parentId,
        )

        const parentExists = parentDependency !== undefined
        const childExists =
          parentDependency?.childProps?.includes(childId) ?? false

        if (parentExists) {
          if (childExists) {
            const updatedChildProps = parentDependency?.childProps?.filter(
              (child) => child !== childId,
            )

            if ((updatedChildProps?.length ?? 0) > 0) {
              return dependencies.map((dep) =>
                dep?.parentProp === parentId
                  ? { ...dep, childProps: updatedChildProps }
                  : dep,
              )
            }

            return dependencies.filter((dep) => dep?.parentProp !== parentId)
          }

          return dependencies.map((dep) =>
            dep?.parentProp === parentId
              ? {
                  ...dep,
                  childProps: [
                    ...new Set([...(dep.childProps ?? []), childId]),
                  ],
                }
              : dep,
          )
        }

        return [
          ...dependencies,
          {
            parentProp: parentId,
            childProps: [childId],
            isSelected: false,
          },
        ]
      }

      updatedDependencies = idsToToggle.reduce(
        (deps, id) => toggleChildForParent(deps, activeId, id),
        updatedDependencies,
      )

      const updatedForm = {
        ...form,
        dependencies: updatedDependencies,
      }

      update(updatedForm)

      return {
        ...state,
        form: updatedForm,
      }
    }

    case 'TOGGLE_IS_MULTI': {
      const currentData = activeItem.data as FormSystemScreen

      const newActive = {
        ...activeItem,
        data: {
          ...currentData,
          isMulti: action.payload.checked,
        },
      }
      action.payload.update(newActive)
      return {
        ...state,
        activeItem: newActive,
        form: {
          ...form,
          screens: screens?.map((g) =>
            g?.id === currentData?.id ? newActive.data : g,
          ),
        },
      }
    }

    case 'CHANGE_MULTI_MAX': {
      const currentData = activeItem.data as FormSystemScreen
      const newActive = {
        ...activeItem,
        data: {
          ...currentData,
          multiMax: action.payload.value,
        },
      }
      action.payload.update(newActive)
      return {
        ...state,
        activeItem: newActive,
        form: {
          ...form,
          screens: screens?.map((g) =>
            g?.id === currentData?.id ? newActive.data : g,
          ),
        },
      }
    }

    case 'TOGGLE_SHOULD_VALIDATE': {
      const currentData = activeItem.data as FormSystemScreen
      const newActive = {
        ...activeItem,
        data: {
          ...currentData,
          shouldValidate: action.payload.checked ? true : false,
        },
      }
      action.payload.update(newActive)
      return {
        ...state,
        activeItem: newActive,
        form: {
          ...form,
          screens: screens?.map((g) =>
            g?.id === currentData?.id ? newActive.data : g,
          ),
        },
      }
    }

    case 'SET_SCREEN_INPUT_FIELD_IDS': {
      const currentData = activeItem.data as FormSystemScreen
      const newActive = {
        ...activeItem,
        data: { ...currentData, inputFieldIds: action.payload.value },
      }
      return {
        ...state,
        activeItem: newActive,
        form: {
          ...form,
          screens: screens?.map((screen) =>
            screen?.id === currentData.id ? newActive.data : screen,
          ),
        },
      }
    }

    case 'CHANGE_CERTIFICATION': {
      const { certificate, checked } = action.payload
      const updatedCertifications = checked
        ? [...(form.certificationTypes ?? []), certificate]
        : form.certificationTypes?.filter((c) => c?.id !== certificate.id)
      return {
        ...state,
        form: {
          ...form,
          certificationTypes: updatedCertifications,
        },
      }
    }
    // Input settings
    case 'SET_MESSAGE_WITH_LINK_SETTINGS': {
      const field = activeItem.data as FormSystemField
      const { property, lang: langg, value, checked, update } = action.payload
      const lang = langg ?? 'is'

      const newField = {
        ...field,
        fieldSettings: {
          ...field.fieldSettings,
          [property]: property === 'hasLink' ? checked : value,
          ...(property === 'buttonText'
            ? {
                buttonText: {
                  ...field.fieldSettings?.buttonText,
                  [lang]: value,
                },
              }
            : {}),
        },
      }
      if (property === 'hasLink' && update) {
        update({ type: 'Field', data: newField })
      }
      return {
        ...state,
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'SET_FILE_UPLOAD_SETTINGS': {
      const field = activeItem.data as FormSystemField
      const { property, checked, value, update } = action.payload

      const updateFileTypesArray = (): string => {
        const allExt = Object.keys(FILE_TYPE_MAP).filter((k) => k !== '*')
        const nextValue = String(value ?? '').trim()

        const existingList = (field.fieldSettings?.fileTypes ?? '')
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t.length > 0)

        const hadStar = existingList.includes('*')

        // Toggle "*"
        if (nextValue === '*') {
          return checked ? ['*', ...allExt].join(',') : ''
        }

        // Selected set: if "*" was selected, treat all extensions as selected
        const selected = new Set<string>(
          hadStar ? allExt : existingList.filter((t) => t !== '*'),
        )

        if (checked) {
          selected.add(nextValue)
        } else {
          selected.delete(nextValue)
        }

        // If after the toggle everything is selected, include "*"
        const nowAllSelected = allExt.every((ext) => selected.has(ext))
        if (nowAllSelected) {
          return ['*', ...allExt].join(',')
        }

        // Partial selection: do NOT include "*"
        return allExt.filter((ext) => selected.has(ext)).join(',')
      }

      const newField = {
        ...field,
        fieldSettings: {
          ...field.fieldSettings,
          [property]:
            property === 'fileTypes'
              ? updateFileTypesArray()
              : property === 'isMulti'
              ? checked
              : value,
        },
      }
      update({ type: 'Field', data: newField })
      return {
        ...state,
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'SET_FIELD_SETTINGS': {
      const field = activeItem.data as FormSystemField
      const { property, value, update } = action.payload
      const isClearingGroup =
        property === 'isCheckboxGroup' &&
        !value &&
        Boolean(field.fieldSettings?.isCheckboxGroup)
      const removedOptionIds = new Set(
        isClearingGroup
          ? field.list?.flatMap((item) => (item?.id ? [item.id] : []))
          : [],
      )
      const newField = {
        ...field,
        ...(isClearingGroup && { list: [] }),
        ...(property === 'isCheckboxGroup' &&
          value && { isPartOfMultiset: false }),
        fieldSettings: {
          ...field.fieldSettings,
          [property]: value,
          ...(property === 'isCheckboxGroup' &&
            value && {
              shouldPopulate: undefined,
              inputFieldIds: undefined,
              isReadonly: undefined,
            }),
        },
      }
      update({ type: 'Field', data: newField })
      return {
        ...state,
        ...(isClearingGroup && { activeListItem: null }),
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          dependencies:
            property === 'isCheckboxGroup' && value
              ? form.dependencies?.filter(
                  (dependency) => dependency?.parentProp !== field.id,
                )
              : isClearingGroup
              ? form.dependencies?.filter(
                  (dependency) =>
                    !removedOptionIds.has(dependency?.parentProp ?? ''),
                )
              : form.dependencies,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'SET_APPLICANT_FIELD_SETTINGS': {
      const { field, property, value } = action.payload
      const newField = {
        ...field,
        fieldSettings: {
          ...field?.fieldSettings,
          [property]: value,
        },
      }
      return {
        ...state,
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'SET_ANY_FIELD_SETTING': {
      const field = activeItem.data as FormSystemField
      const { property, value, update } = action.payload
      const isEnablingPopulation =
        property === 'shouldPopulate' && value === true
      const isClearingGroup = Boolean(
        isEnablingPopulation &&
          field.fieldType === FieldTypesEnum.CHECKBOX &&
          field.fieldSettings?.isCheckboxGroup,
      )
      const removedOptionIds = new Set(
        isClearingGroup
          ? field.list?.flatMap((item) => (item?.id ? [item.id] : []))
          : [],
      )
      const fieldSettings = { ...field.fieldSettings, [property]: value }
      if (isClearingGroup) fieldSettings.isCheckboxGroup = false
      if (property === 'shouldPopulate' && value === false) {
        delete fieldSettings.isReadonly
      }
      const newField = {
        ...field,
        ...(isClearingGroup && { list: [] }),
        isRequired:
          field.fieldType === FieldTypesEnum.FAMILY &&
          property === 'familyType' &&
          (value === FamilyTypes.SPOUSE || value === FamilyTypes.APPLICANT_INFO)
            ? false
            : field.isRequired,
        isPartOfMultiset:
          field.fieldType === FieldTypesEnum.FAMILY &&
          property === 'familyType' &&
          value === FamilyTypes.CHILD
            ? false
            : field.isPartOfMultiset,
        fieldSettings,
      }
      if (update) {
        update({ type: 'Field', data: newField })
      }
      return {
        ...state,
        ...(isClearingGroup && { activeListItem: null }),
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          dependencies: isEnablingPopulation
            ? form.dependencies?.filter(
                (dependency) =>
                  dependency?.parentProp !== field.id &&
                  !removedOptionIds.has(dependency?.parentProp ?? ''),
              )
            : form.dependencies,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'SET_ZENDESK_FIELD_SETTINGS': {
      const field = activeItem.data as FormSystemField
      const { property, value, update } = action.payload
      const newField = {
        ...field,
        fieldSettings: {
          ...removeTypename(field.fieldSettings ?? {}),
          [property]: value,
        },
      }
      update({ type: 'Field', data: newField })
      return {
        ...state,
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'SET_PAYMENT_SETTINGS': {
      const {
        chargeItemCode,
        chargeItemName,
        chargeType,
        performingOrgID,
        update,
        field,
      } = action.payload
      const { priceAmount, ...fieldSettings } = removeTypename(
        field.fieldSettings ?? {},
      )

      const newField = {
        ...field,
        name: {
          is: chargeItemName,
          en: chargeItemName,
        },
        fieldSettings: {
          ...fieldSettings,
          chargeItemCode,
          chargeItemName,
          chargeType,
          performingOrgID,
        },
      }
      update({ type: 'Field', data: newField })
      return {
        ...state,
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'SET_PAYMENT_QUANTITY_SETTINGS': {
      const { paymentField, paymentQuantityId, update } = action.payload
      const hasPaymentQuantity =
        paymentField.fieldSettings?.paymentQuantityId === paymentQuantityId
      const newField = {
        ...paymentField,
        fieldSettings: {
          ...paymentField.fieldSettings,
          paymentQuantityId: hasPaymentQuantity ? undefined : paymentQuantityId,
        },
      }
      update({ type: 'Field', data: newField })
      return {
        ...state,
        form: {
          ...form,
          fields: fields?.map((i) =>
            i?.id === paymentField.id ? newField : i,
          ),
        },
      }
    }
    case 'SET_LIST_ITEM_SELECTED': {
      const { id } = action.payload
      const field = activeItem.data as FormSystemField
      const list = field.list ?? []
      const newField = {
        ...field,
        list: list
          .filter((l): l is FormSystemListItem => l !== null && l !== undefined)
          .map((l: FormSystemListItem) =>
            l.id === id
              ? { ...l, isSelected: !l.isSelected }
              : field.fieldSettings?.isCheckboxGroup
              ? l
              : { ...l, isSelected: false },
          ),
      }

      return {
        ...state,
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'REMOVE_LIST_ITEM': {
      const { id } = action.payload
      const field = activeItem.data as FormSystemField
      const list = field.list ?? []
      const newField = {
        ...field,
        list: list.filter(
          (l: FormSystemListItem | null | undefined): l is FormSystemListItem =>
            l !== null && l !== undefined && l.id !== id,
        ),
      }
      return {
        ...state,
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }

    case 'ADD_LIST_ITEM': {
      const field = activeItem.data as FormSystemField
      const newField = {
        ...field,
        list: [...(field?.list ?? []), action.payload.newListItem],
      }

      return {
        ...state,
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'SET_LIST_ITEMS': {
      const field = activeItem.data as FormSystemField
      const newField = {
        ...field,
        list: action.payload.listItems,
      }

      return {
        ...state,
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'SET_FIELD_REGISTRATION_SLOTS': {
      const { fieldId, registrationSlots } = action.payload
      const isActive =
        activeItem.type === 'Field' && activeItem.data?.id === fieldId
      const field = isActive
        ? (activeItem.data as FormSystemField)
        : fields?.find((item) => item?.id === fieldId)
      if (!field) return state
      const newField = { ...field, registrationSlots }
      return {
        ...state,
        ...(isActive && {
          activeItem: { type: 'Field', data: newField },
        }),
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === fieldId ? newField : i)),
        },
      }
    }
    case 'CHANGE_LIST_ITEM': {
      const { value, id, fieldId } = action.payload
      const isActive =
        activeItem.type === 'Field' &&
        (!fieldId || activeItem.data?.id === fieldId)
      // A queued requirement save can finish after the editor switches fields.
      if (!isActive && action.payload.property !== 'isRequired') return state
      const field = isActive
        ? (activeItem.data as FormSystemField)
        : fields?.find((item) => item?.id === fieldId)
      if (!field) return state
      const list = field.list ?? []
      const listItem = list.find((l) => l?.id === id)
      if (!listItem) return state

      const newListItem = {
        ...listItem,
        [action.payload.property]: !('lang' in action.payload)
          ? value
          : {
              ...listItem[action.payload.property],
              [action.payload.lang]: value,
            },
      }

      const newField = {
        ...field,
        list: list
          .filter((l): l is FormSystemListItem => l != null)
          .map((l: FormSystemListItem) => {
            if (l.id === id) {
              return newListItem
            }
            return l
          }),
      }

      return {
        ...state,
        activeItem: isActive ? { type: 'Field', data: newField } : activeItem,
        form: {
          ...form,
          fields: fields?.map((i) => (i?.id === field.id ? newField : i)),
        },
      }
    }
    case 'CLEAR_FIELD_POPULATION': {
      const field = activeItem.data as FormSystemField
      const fieldSettings: FormSystemFieldSettings = {
        ...field.fieldSettings,
        shouldPopulate: false,
        inputFieldIds: [],
      }
      delete fieldSettings.isReadonly
      const newField = { ...field, fieldSettings }
      const updatedActiveItem: ActiveItem = { type: 'Field', data: newField }
      action.payload.update(updatedActiveItem)
      return {
        ...state,
        activeItem: updatedActiveItem,
        form: {
          ...form,
          fields: fields?.map((f) => (f?.id === field.id ? newField : f)),
        },
      }
    }
    case 'SET_LIST_TYPE': {
      const field = activeItem.data as FormSystemField
      const { listType, update } = action.payload
      const newField = {
        ...field,
        fieldSettings: {
          ...field.fieldSettings,
          listType: listType,
        },
      }
      update({ type: 'Field', data: newField })
      return {
        ...state,
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          fields: fields?.map((f) => (f?.id === field.id ? newField : f)),
        },
      }
    }
    // Drag and Drop
    case 'SECTION_OVER_SECTION': {
      const activeIndex = sections?.findIndex(
        (section) => section?.id === action.payload.activeId,
      ) as number
      const overIndex = sections?.findIndex(
        (section) => section?.id === action.payload.overId,
      ) as number
      const updatedSections = arrayMove(sections || [], activeIndex, overIndex)
      return {
        ...state,
        form: {
          ...form,
          sections: updatedSections,
        },
      }
    }
    case 'SCREEN_OVER_SECTION': {
      const activeIndex = screens?.findIndex(
        (screen) => screen?.id === action.payload.activeId,
      ) as number
      const overIndex = sections?.findIndex(
        (section) => section?.id === action.payload.overId,
      ) as number
      const updatedScreens = screens as FormSystemScreen[]
      if (sections && sections[overIndex]) {
        updatedScreens[activeIndex].sectionId = action.payload.overId as string
      }
      return {
        ...state,
        form: {
          ...form,
          screens: arrayMove(updatedScreens, activeIndex, activeIndex),
        },
      }
    }
    case 'SCREEN_OVER_SCREEN': {
      const activeIndex = screens?.findIndex(
        (screen) => screen?.id === action.payload.activeId,
      ) as number
      const overIndex = screens?.findIndex(
        (screen) => screen?.id === action.payload.overId,
      ) as number
      const updatedScreens = screens as FormSystemScreen[]
      if (updatedScreens[activeIndex] && updatedScreens[overIndex]) {
        if (
          updatedScreens[activeIndex].sectionId !==
          updatedScreens[overIndex].sectionId
        ) {
          updatedScreens[activeIndex].sectionId =
            updatedScreens[overIndex].sectionId
          return {
            ...state,
            form: {
              ...form,
              screens: arrayMove(updatedScreens, activeIndex, overIndex - 1),
            },
          }
        }
        return {
          ...state,
          form: {
            ...form,
            screens: arrayMove(updatedScreens, activeIndex, overIndex),
          },
        }
      }
      return state
    }
    case 'FIELD_OVER_SCREEN': {
      const activeIndex = fields?.findIndex(
        (field) => field?.id === action.payload.activeId,
      ) as number
      const overIndex = screens?.findIndex(
        (screen) => screen?.id === action.payload.overId,
      ) as number
      const updatedFields = fields?.map((input) => ({
        ...input,
      })) as FormSystemField[]
      if (screens && screens[overIndex]) {
        updatedFields[activeIndex].screenId = action.payload.overId as string
      }
      return {
        ...state,
        form: {
          ...form,
          fields: arrayMove(updatedFields, activeIndex, overIndex),
        },
      }
    }
    case 'FIELD_OVER_FIELD': {
      const activeIndex = fields?.findIndex(
        (field) => field?.id === action.payload.activeId,
      ) as number
      const overIndex = fields?.findIndex(
        (field) => field?.id === action.payload.overId,
      ) as number
      const updatedFields = fields as FormSystemField[]
      if (updatedFields[activeIndex] && updatedFields[overIndex]) {
        if (
          updatedFields[activeIndex].screenId !==
          updatedFields[overIndex].screenId
        ) {
          updatedFields[activeIndex].screenId =
            updatedFields[overIndex].screenId
          return {
            ...state,
            form: {
              ...form,
              fields: arrayMove(updatedFields, activeIndex, overIndex - 1),
            },
          }
        }
        return {
          ...state,
          form: {
            ...form,
            fields: arrayMove(updatedFields, activeIndex, overIndex),
          },
        }
      }
      return state
    }
    case 'LIST_ITEM_OVER_LIST_ITEM': {
      const fieldItem = activeItem.data as FormSystemField
      const list = fieldItem.list as FormSystemListItem[]
      const { activeId, overId } = action.payload
      if (!list) {
        return state
      }
      const activeIndex = list.findIndex(
        (listItem) => listItem?.id === activeId,
      )
      const overIndex = list.findIndex((listItem) => listItem?.id === overId)

      const newField: FormSystemField = {
        ...fieldItem,
        list: arrayMove<FormSystemListItem>(list, activeIndex, overIndex).map(
          (l: FormSystemListItem, i: number) => ({
            ...l,
            displayOrder: i,
          }),
        ),
      }
      return {
        ...state,
        activeItem: {
          type: 'Field',
          data: newField,
        },
        form: {
          ...form,
          fields: fields?.map((field) =>
            field?.id === fieldItem.id ? newField : field,
          ),
        },
      }
    }
    case 'REMOVE_DEPENDENCIES': {
      const { activeId, update } = action.payload
      const id = String(activeId)

      const source = (form.dependencies ?? []).filter(
        (dep) => dep !== null && dep !== undefined,
      ) as NonNullable<typeof form.dependencies>

      const updatedDependencies = source
        .filter((dep) => dep?.parentProp !== id)
        .map((dep) => ({
          ...dep,
          childProps: dep?.childProps?.filter((child) => child !== id),
        }))
        .filter((dep) => (dep.childProps?.length ?? 0) > 0)

      const updatedForm = {
        ...form,
        dependencies: updatedDependencies,
      }
      update(updatedForm)
      return { ...state, form: updatedForm }
    }
    case 'REMOVE_LIST_DEPENDENCIES': {
      const { field, update } = action.payload
      const safeDependencies = (form?.dependencies ?? []).filter(
        (dep): dep is FormSystemDependency => dep != null,
      )

      const updatedDependencies = removeParentDependency(
        safeDependencies,
        field,
      )
      const updatedForm = {
        ...form,
        dependencies: updatedDependencies,
      }
      update(updatedForm)
      return { ...state, form: updatedForm }
    }
    case 'SET_FORM': {
      return {
        ...state,
        form: action.payload.form,
      }
    }
    case 'SET_COMPLETED_TITLE': {
      const { lang, newValue } = action.payload
      const updatedForm = {
        ...form,
        sectionInfo: {
          ...(form.sectionInfo ?? {}),
          title: {
            ...(form.sectionInfo?.title ?? { is: '', en: '' }),
            [lang]: newValue,
          },
          confirmationHeader: form.sectionInfo?.confirmationHeader ?? {
            is: '',
            en: '',
          },
          confirmationText: form.sectionInfo?.confirmationText ?? {
            is: '',
            en: '',
          },
          additionalInfo: form.sectionInfo?.additionalInfo ?? [],
          additionalPremises: form.sectionInfo?.additionalPremises ?? [],
        },
      }
      return {
        ...state,
        form: updatedForm,
      }
    }
    case 'SET_COMPLETED_TEXT': {
      const { lang, newValue } = action.payload
      return {
        ...state,
        form: {
          ...form,
          sectionInfo: {
            ...(form.sectionInfo ?? {}),
            title: form.sectionInfo?.title ?? { is: '', en: '' },
            confirmationHeader: form.sectionInfo?.confirmationHeader ?? {
              is: '',
              en: '',
            },
            confirmationText: {
              ...(form.sectionInfo?.confirmationText ?? {
                is: '',
                en: '',
              }),
              [lang]: newValue,
            },
            additionalInfo: form.sectionInfo?.additionalInfo ?? [],
            additionalPremises: form.sectionInfo?.additionalPremises ?? [],
          },
        },
      }
    }
    case 'SET_COMPLETED_CONFIRMATION_HEADER': {
      const { lang, newValue } = action.payload
      return {
        ...state,
        form: {
          ...form,
          sectionInfo: {
            ...(form.sectionInfo ?? {}),
            title: form.sectionInfo?.title ?? { is: '', en: '' },
            confirmationHeader: {
              ...(form.sectionInfo?.confirmationHeader ?? {
                is: '',
                en: '',
              }),
              [lang]: newValue,
            },
            confirmationText: form.sectionInfo?.confirmationText ?? {
              is: '',
              en: '',
            },
            additionalInfo: form.sectionInfo?.additionalInfo ?? [],
            additionalPremises: form.sectionInfo?.additionalPremises ?? [],
          },
        },
      }
    }
    case 'SET_COMPLETED_ADDITIONAL_INFO': {
      const newForm = {
        ...form,
        sectionInfo: {
          ...(form.sectionInfo ?? {}),
          title: form.sectionInfo?.title ?? { is: '', en: '' },
          confirmationHeader: form.sectionInfo?.confirmationHeader ?? {
            is: '',
            en: '',
          },
          confirmationText: form.sectionInfo?.confirmationText ?? {
            is: '',
            en: '',
          },
          additionalInfo: action.payload.newValue,
          additionalPremises: form.sectionInfo?.additionalPremises ?? [],
        },
      }
      action.payload.update(newForm)
      return {
        ...state,
        form: newForm,
      }
    }
    case 'SET_ADDITIONAL_PREMISES': {
      const { newValue, update } = action.payload
      const newForm = {
        ...form,
        sectionInfo: {
          ...(form.sectionInfo ?? {}),
          title: form.sectionInfo?.title ?? { is: '', en: '' },
          confirmationHeader: form.sectionInfo?.confirmationHeader ?? {
            is: '',
            en: '',
          },
          confirmationText: form.sectionInfo?.confirmationText ?? {
            is: '',
            en: '',
          },
          additionalInfo: form.sectionInfo?.additionalInfo ?? [],
          additionalPremises: Array.isArray(newValue)
            ? newValue
            : form.sectionInfo?.additionalPremises ?? [],
        },
      }
      if (update) {
        update(newForm)
      }
      return {
        ...state,
        form: newForm,
      }
    }
    default:
      return state
  }
}
