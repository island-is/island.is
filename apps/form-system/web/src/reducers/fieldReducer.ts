import {
  Action,
  applyDependencyVisibility,
  ApplicationState,
} from '@island.is/form-system/ui'
import { setFieldValue } from './fieldReducerUtils'
import { setError } from './reducerUtils'
import { updatePaymentSectionVisibility } from '../utils/payment'
import {
  FormSystemListItem,
  FormSystemLanguageType,
  FormSystemScreen,
  FormSystemValueDto,
} from '@island.is/api/schema'

export const fieldReducer = (
  state: ApplicationState,
  action: Action,
): ApplicationState => {
  switch (action.type) {
    case 'INVALIDATE_POPULATED_OPTIONS': {
      const { id } = action.payload
      const populatedOptions = { ...state.populatedOptions }
      delete populatedOptions[id]
      return {
        ...state,
        populatedOptions,
        loadingFieldIds: state.loadingFieldIds?.filter(
          (fieldId) => fieldId !== id,
        ),
      }
    }
    case 'APPLY_POPULATED_VALUES': {
      const { id, screenId, values, options } = action.payload
      const updated = values
        ? setFieldValues(state, id, values, screenId)
        : state
      return options
        ? {
            ...updated,
            populatedOptions: { ...updated.populatedOptions, [id]: options },
          }
        : updated
    }
    case 'SET_FIELD_VALUES': {
      const { id, values } = action.payload
      return setFieldValues(state, id, values)
    }
    case 'SET_LIST_VALUE': {
      const { id, value, valueIndex } = action.payload
      const values = {
        label: value?.label,
        value: value?.value,
      }
      return setMultipleFieldValues(state, id, values, valueIndex)
    }
    case 'SET_ASSET_VALUE': {
      const {
        registrationNumber,
        model,
        color,
        propertyNumber,
        address,
        postalCode,
        municipality,
        id,
        valueIndex,
      } = action.payload
      const values = {
        registrationNumber,
        model,
        color,
        propertyNumber,
        address,
        postalCode,
        municipality,
      }
      return setMultipleFieldValues(state, id, values, valueIndex)
    }
    case 'SET_CHECKBOX_VALUE': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'checkboxValue', id, value, valueIndex)
    }
    case 'SET_BANK_ACCOUNT': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'bankAccount', id, value, valueIndex)
    }
    case 'SET_CURRENCY': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'iskNumber', id, value, valueIndex)
    }
    case 'SET_EMAIL': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'email', id, value, valueIndex)
    }
    case 'SET_NATIONAL_ID': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'nationalId', id, value, valueIndex)
    }
    case 'SET_PHONE_NUMBER': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'phoneNumber', id, value, valueIndex)
    }
    case 'SET_TEXT': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'text', id, value, valueIndex)
    }
    case 'SET_NUMBER': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'number', id, value, valueIndex)
    }
    case 'SET_DATE': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(
        state,
        'date',
        id,
        value ? new Date(value) : null,
        valueIndex,
      )
    }
    // case 'SET_PROPERTY_NUMBER': {
    //   const { value, id } = action.payload
    //   return setMultipleFieldValues(state, id, value)
    // }
    case 'SET_TIME': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'time', id, value, valueIndex)
    }
    case 'SET_FIELD_ERROR': {
      const { fieldId, hasError } = action.payload
      return setError(state, fieldId, hasError)
    }
    case 'SET_NAME': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'name', id, value, valueIndex)
    }
    case 'SET_MARITAL_STATUS': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 'maritalStatus', id, value, valueIndex)
    }
    case 'SET_ADDRESS': {
      const { address, postalCode, municipality, id, valueIndex } =
        action.payload
      const value = {
        address: address,
        postalCode: postalCode,
        municipality: municipality,
      }

      return setMultipleFieldValues(state, id, value, valueIndex)
    }
    case 'SET_FILES': {
      const { value, id, valueIndex } = action.payload
      return setFieldValue(state, 's3Key', id, value, valueIndex)
    }
    case 'SET_PAYMENT_QUANTITY': {
      const { value, id } = action.payload
      return setFieldValue(state, 'number', id, value)
    }
    case 'SET_FIELD_LIST': {
      const { id, list, placeholder } = action.payload
      return setFieldList(state, id, list, placeholder)
    }
    default:
      return state
  }
}

const setFieldValues = (
  state: ApplicationState,
  fieldId: string,
  values: FormSystemValueDto[],
  screenId?: string,
): ApplicationState => {
  const currentScreen = state.currentScreen
  if (screenId) {
    const visibility = applyDependencyVisibility(
      state.sections.map((section) => ({
        ...section,
        screens: section.screens?.map((screen) =>
          screen?.id !== screenId
            ? screen
            : {
                ...screen,
                fields: screen.fields?.map((field) =>
                  field?.id === fieldId ? { ...field, values } : field,
                ),
              },
        ),
      })),
      state.application.dependencies ?? [],
    )
    const sections = updatePaymentSectionVisibility(
      visibility.sections,
      state.application.hasPayment,
    )
    return {
      ...state,
      sections,
      screens: sections
        .flatMap((section) => section.screens ?? [])
        .filter((screen): screen is FormSystemScreen => screen != null),
      application: {
        ...state.application,
        sections,
        dependencies: visibility.dependencies,
      },
      currentSection: {
        ...state.currentSection,
        data: sections[state.currentSection.index],
      },
      currentScreen: currentScreen && {
        ...currentScreen,
        data:
          sections[state.currentSection.index]?.screens?.[
            currentScreen.index
          ] ?? undefined,
      },
    }
  }
  if (!currentScreen?.data) return state

  const updatedScreen = {
    ...currentScreen.data,
    fields: currentScreen.data.fields?.map((field) =>
      field?.id === fieldId ? { ...field, values } : field,
    ),
  }
  const sections = state.sections.map((section) => ({
    ...section,
    screens: section.screens?.map((screen) =>
      screen?.id === updatedScreen.id ? updatedScreen : screen,
    ),
  }))

  return {
    ...state,
    sections,
    application: { ...state.application, sections },
    currentSection: {
      ...state.currentSection,
      data: sections[state.currentSection.index],
    },
    currentScreen: { ...currentScreen, data: updatedScreen },
  }
}

const setMultipleFieldValues = (
  state: ApplicationState,
  id: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  values: Record<string, any>,
  valueIndex?: number,
): ApplicationState => {
  return Object.entries(values).reduce(
    (acc, [fieldName, fieldValue]) =>
      setFieldValue(acc, fieldName, id, fieldValue, valueIndex),
    state,
  )
}

const setFieldList = (
  state: ApplicationState,
  fieldId: string,
  list: FormSystemListItem[],
  placeholder?: FormSystemLanguageType | null | undefined,
): ApplicationState => {
  const currentScreen = state.currentScreen
  if (!currentScreen?.data) return state

  const screen = currentScreen.data
  const updatedScreen = {
    ...screen,
    fields: screen.fields?.map((f) => (f?.id === fieldId ? { ...f, list } : f)),
  }

  const updatedSections = state.sections.map((section) => ({
    ...section,
    screens: section.screens?.map((s) =>
      s?.id === updatedScreen.id ? updatedScreen : s,
    ),
  }))

  return {
    ...state,
    externalListPlaceholders: [
      ...(state.externalListPlaceholders ?? []).filter(
        (p) => p.fieldId !== fieldId,
      ),
      { fieldId, placeholder },
    ],
    sections: updatedSections,
    application: { ...state.application, sections: updatedSections },
    currentScreen: {
      ...currentScreen,
      data:
        updatedSections[state.currentSection.index]?.screens?.[
          currentScreen.index
        ] ?? undefined,
    },
  }
}
