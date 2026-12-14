import { FormSystemDependency, FormSystemField } from '@island.is/api/schema'
import {
  FamilyTypes,
  FieldTypesEnum,
  ListTypesEnum,
} from '@island.is/form-system/enums'
import {
  AlertMessage,
  Button,
  Checkbox,
  Input,
  RadioButton,
  ToggleSwitchCheckbox,
} from '@island.is/island-ui/core'
import { expect, it, jest } from '@jest/globals'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import {
  ComponentProps,
  ReactNode,
  useContext,
  useReducer,
  useRef,
  useState,
} from 'react'
import { IntlProvider } from 'react-intl'
import { ControlContext } from '../../../../../../../context/ControlContext'
import { controlReducer } from '../../../../../../../hooks/controlReducer'
import { NavbarSelectStatus } from '../../../../../../../lib/utils/interfaces'
import { BaseInput } from '../../BaseInput'
import { CheckboxSettings } from './CheckboxSettings'
import { TextFieldSettings } from './TextFieldSettings'
import { ListSettings } from './ListSettings'

jest.mock('@apollo/client', () => ({
  useLazyQuery: () => [jest.fn()],
  useMutation: () => [jest.fn()],
}))
jest.mock('@island.is/form-system/graphql', () => ({}))
jest.mock('./ListFromUrl', () => ({ ListFromUrl: () => null }))

jest.mock('../../../../../MainContent.css', () => ({
  identifierToggle: 'toggle',
}))

jest.mock('@island.is/form-system/ui', () => ({
  m: {
    type: { id: 'type', defaultMessage: 'Type' },
    chooseType: { id: 'chooseType', defaultMessage: 'Choose type' },
    name: { id: 'name', defaultMessage: 'Name' },
    nameEnglish: { id: 'nameEnglish', defaultMessage: 'English name' },
    required: { id: 'required', defaultMessage: 'Required' },
    informationText: { id: 'informationText', defaultMessage: 'Information' },
    informationTextEnglish: {
      id: 'informationTextEnglish',
      defaultMessage: 'English information',
    },
    tooltip: { id: 'tooltip', defaultMessage: 'Tooltip' },
    tooltipEnglish: { id: 'tooltipEnglish', defaultMessage: 'English tooltip' },
    subLabel: { id: 'subLabel', defaultMessage: 'Sublabel' },
    subLabelEnglish: {
      id: 'subLabelEnglish',
      defaultMessage: 'English sublabel',
    },
    largeTextArea: { id: 'largeTextArea', defaultMessage: 'Large text area' },
    largeCheckbox: { id: 'largeCheckbox', defaultMessage: 'Large checkbox' },
    checkboxRequireAtLeastOne: {
      id: 'checkboxRequireAtLeastOne',
      defaultMessage: 'At least one checkbox',
    },
    checkboxRequireAll: {
      id: 'checkboxRequireAll',
      defaultMessage: 'All checkboxes',
    },
    singleCheckbox: { id: 'singleCheckbox', defaultMessage: 'Single checkbox' },
    checkboxGroup: { id: 'checkboxGroup', defaultMessage: 'Checkbox group' },
    clearCheckboxGroupConfirm: {
      id: 'clearCheckboxGroupConfirm',
      defaultMessage:
        'Switching removes all list items and their parent dependencies. Continue?',
    },
    clearCheckboxDependenciesConfirm: {
      id: 'clearCheckboxDependenciesConfirm',
      defaultMessage:
        'Switching removes dependencies where this field is the parent. Continue?',
    },
    checkboxGroupPopulation: {
      id: 'checkboxGroupPopulation',
      defaultMessage: 'Turn off Populate to use a checkbox group',
    },
    listBuilder: { id: 'listBuilder', defaultMessage: 'List builder' },
    customList: { id: 'customList', defaultMessage: 'Custom list' },
    predeterminedLists: {
      id: 'predeterminedLists',
      defaultMessage: 'Predetermined lists',
    },
    areYouSure: { id: 'areYouSure', defaultMessage: 'Are you sure?' },
    clearDropdownPopulationConfirm: {
      id: 'clearDropdownPopulationConfirm',
      defaultMessage: 'This will clear the Populate settings.',
    },
    cancel: { id: 'cancel', defaultMessage: 'Cancel' },
    confirm: { id: 'confirm', defaultMessage: 'Confirm' },
    chooseListType: { id: 'chooseListType', defaultMessage: 'Choose list' },
    listFromUrlDeprecationWarning: {
      id: 'listFromUrlDeprecationWarning',
      defaultMessage: 'List from URL will be deprecated. Use Populate instead.',
    },
    isPartOfMulti: { id: 'isPartOfMulti', defaultMessage: 'Part of multiset' },
    connect: { id: 'connect', defaultMessage: 'Connect' },
  },
}))

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
  }),
}))

jest.mock('@island.is/island-ui/core', () => ({
  AlertMessage: ({ type, message }: ComponentProps<typeof AlertMessage>) => (
    <div data-alert-type={type}>{message}</div>
  ),
  Box: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  GridColumn: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  GridRow: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Stack: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Inline: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Button: ({ children, disabled, onClick }: ComponentProps<typeof Button>) => (
    <button disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
  ModalBase: ({
    isVisible,
    modalLabel,
    onVisibilityChange,
    children,
  }: {
    isVisible: boolean
    modalLabel: string
    onVisibilityChange: (visible: boolean) => void
    children: (props: { closeModal: () => void }) => ReactNode
  }) =>
    isVisible ? (
      <div role="dialog" aria-label={modalLabel}>
        {children({ closeModal: () => onVisibilityChange(false) })}
      </div>
    ) : null,
  Select: () => null,
  RadioButton: ({
    label,
    name,
    checked,
    disabled,
    onChange,
  }: ComponentProps<typeof RadioButton>) => (
    <label>
      <input
        type="radio"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      {label}
    </label>
  ),
  ToggleSwitchCheckbox: ({
    label,
    checked,
    disabled,
    onChange,
  }: ComponentProps<typeof ToggleSwitchCheckbox>) => (
    <label>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  ),
  Checkbox: ({
    label,
    large,
    subLabel,
    checked,
    disabled,
    onChange,
  }: ComponentProps<typeof Checkbox>) => (
    <label>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      {label}
      {large && subLabel && <span>{subLabel}</span>}
    </label>
  ),
  Input: ({
    label,
    name,
    value,
    readOnly,
    onChange,
    onFocus,
    onBlur,
  }: ComponentProps<typeof Input>) => (
    <label>
      {label}
      <input
        name={name}
        value={value}
        readOnly={readOnly}
        onChange={onChange}
        onFocus={onFocus}
        onBlur={onBlur}
      />
    </label>
  ),
}))

const renderSettings = (
  fieldType = 'TEXTBOX',
  isReadOnly = false,
  subLabel = { is: '', en: '' },
  isLarge = false,
  content: Pick<FormSystemField, 'informationText' | 'tooltip'> = {
    informationText: { is: 'Information text', en: '' },
    tooltip: { is: 'Help text', en: '' },
  },
  fieldOverrides: Partial<FormSystemField> = {},
  dependencies: FormSystemDependency[] = [],
  submissionServiceUrl = 'service',
) => {
  const controlDispatch = jest.fn()
  const updateActiveItem = jest.fn()
  const setSelectStatus = jest.fn()
  const setFocus = jest.fn()
  const getTranslation = jest.fn(async (_text: string) => ({
    translation: 'Translated text',
  }))
  const field = {
    id: 'field',
    fieldType,
    fieldSettings: { isLarge, subLabel },
    ...content,
    ...fieldOverrides,
  } as FormSystemField
  const otherField = { ...field, id: 'other-field' }
  let selectField: (field: FormSystemField) => void
  let removeOriginalField: () => void
  let changeOriginalInformation: (text: string) => void
  const Settings = () => {
    const defaults = useContext(ControlContext)
    const [predeterminedMode, setPredeterminedMode] = useState(
      Boolean(
        field.fieldSettings?.listType &&
          field.fieldSettings.listType !== ListTypesEnum.CUSTOM,
      ),
    )
    const [control, dispatch] = useReducer(controlReducer, {
      ...defaults.control,
      activeItem: {
        ...defaults.control.activeItem,
        type: 'Field',
        data: field,
      },
      form: {
        ...defaults.control.form,
        submissionServiceUrl,
        fields: [field, otherField],
        dependencies,
        screens: field.screenId
          ? [{ id: field.screenId, sectionId: 'section', isMulti: true }]
          : [],
      },
      isReadOnly,
    })
    const controlRef = useRef(control)
    controlRef.current = control
    selectField = (data) =>
      dispatch({
        type: 'SET_ACTIVE_ITEM',
        payload: { activeItem: { type: 'Field', data } },
      })
    removeOriginalField = () =>
      dispatch({
        type: 'REMOVE_FIELD',
        payload: { id: field.id, skipActiveItem: true },
      })
    changeOriginalInformation = (newValue) =>
      dispatch({
        type: 'CHANGE_FIELD_TEXT',
        payload: {
          fieldId: field.id,
          property: 'informationText',
          lang: 'is',
          newValue,
        },
      })
    return (
      <ControlContext.Provider
        value={{
          ...defaults,
          control,
          controlDispatch: (action) => {
            controlDispatch(action)
            dispatch(action)
          },
          updateActiveItem,
          setSelectStatus,
          setFocus,
          focus: '',
          getTranslation,
          getField: (fieldId) =>
            controlRef.current.form.fields?.find(
              (item) => item?.id === fieldId,
            ) ?? undefined,
        }}
      >
        <IntlProvider locale="is" defaultLocale="is" messages={{}}>
          <BaseInput />
          {fieldType === 'TEXTBOX' && <TextFieldSettings />}
          {fieldType === 'CHECKBOX' && <CheckboxSettings />}
          {fieldType === 'RADIO_BUTTONS' && <ListSettings />}
          {fieldType === 'DROPDOWN_LIST' && (
            <ListSettings
              dropdownMode={{
                isPredetermined: predeterminedMode,
                onChange: setPredeterminedMode,
              }}
            />
          )}
        </IntlProvider>
      </ControlContext.Provider>
    )
  }
  render(<Settings />)
  return {
    controlDispatch,
    updateActiveItem,
    setSelectStatus,
    setFocus,
    getTranslation,
    selectOtherField: () => selectField(otherField),
    selectOriginalField: () => selectField(field),
    removeOriginalField: () => removeOriginalField(),
    changeOriginalInformation: (text: string) =>
      changeOriginalInformation(text),
  }
}

it.each([
  [FamilyTypes.APPLICANT_INFO, false],
  [FamilyTypes.APPLICANT_INFO, true],
  [FamilyTypes.SPOUSE, false],
  [FamilyTypes.SPOUSE, true],
])(
  'hides Required for %s family fields (read-only: %s)',
  (familyType, isReadOnly) => {
    const { controlDispatch, updateActiveItem } = renderSettings(
      FieldTypesEnum.FAMILY,
      isReadOnly,
      undefined,
      false,
      {},
      {
        isRequired: false,
        fieldSettings: { familyType },
      },
    )

    expect(screen.queryByRole('checkbox', { name: 'Required' })).toBeNull()
    expect(controlDispatch).not.toHaveBeenCalled()
    expect(updateActiveItem).not.toHaveBeenCalled()
  },
)

it.each([FamilyTypes.APPLICANT_INFO, FamilyTypes.SPOUSE])(
  'allows clearing a saved Required value for %s without changing family type',
  (familyType) => {
    const { updateActiveItem } = renderSettings(
      FieldTypesEnum.FAMILY,
      false,
      undefined,
      false,
      {},
      { isRequired: true, fieldSettings: { familyType } },
    )
    const checkbox = screen.getByRole('checkbox', { name: 'Required' })
    expect(checkbox).toHaveProperty('checked', true)
    expect(updateActiveItem).not.toHaveBeenCalled()

    fireEvent.click(checkbox)

    expect(updateActiveItem).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          isRequired: false,
          fieldSettings: { familyType },
        }),
      }),
    )
    expect(screen.queryByRole('checkbox', { name: 'Required' })).toBeNull()
  },
)

it.each([
  [FieldTypesEnum.FAMILY, FamilyTypes.CHILD],
  [FieldTypesEnum.FAMILY, FamilyTypes.NATIONAL_ID_ESTATE],
  [FieldTypesEnum.FAMILY, undefined],
  [FieldTypesEnum.TEXTBOX, FamilyTypes.APPLICANT_INFO],
  [FieldTypesEnum.TEXTBOX, FamilyTypes.SPOUSE],
])('retains Required for %s with family type %s', (fieldType, familyType) => {
  const { controlDispatch, updateActiveItem } = renderSettings(
    fieldType,
    false,
    undefined,
    false,
    {},
    { isRequired: false, fieldSettings: { familyType } },
  )

  const checkbox = screen.getByRole('checkbox', {
    name:
      fieldType === FieldTypesEnum.FAMILY && familyType === FamilyTypes.CHILD
        ? 'Krafist (Merkir að a.m.k. eitt barn þarf að vera valið)'
        : 'Required',
  })
  fireEvent.click(checkbox)

  expect(checkbox).toHaveProperty('checked', true)
  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'CHANGE_IS_REQUIRED',
    payload: { update: updateActiveItem },
  })
})

it.each([undefined, false, true])(
  'saves radio column changes immediately and preserves other settings (initial: %s)',
  (isSingleColumn) => {
    const { updateActiveItem } = renderSettings(
      'RADIO_BUTTONS',
      false,
      undefined,
      false,
      {},
      { fieldSettings: { isSingleColumn, shouldPopulate: true } },
    )
    const checkbox = screen.getByRole('checkbox', {
      name: 'Birta einn valkost í hverri línu',
    })
    expect(checkbox).toHaveProperty('checked', isSingleColumn ?? false)
    fireEvent.click(checkbox)
    expect(checkbox).toHaveProperty('checked', !isSingleColumn)
    expect(updateActiveItem).toHaveBeenLastCalledWith({
      type: 'Field',
      data: expect.objectContaining({
        fieldSettings: {
          isSingleColumn: !isSingleColumn,
          shouldPopulate: true,
        },
      }),
    })
    fireEvent.click(checkbox)
    expect(checkbox).toHaveProperty('checked', isSingleColumn ?? false)
    expect(updateActiveItem).toHaveBeenCalledTimes(2)
  },
)

it.each([
  { shouldPopulate: true },
  { shouldPopulate: false, inputFieldIds: ['previous-field'] },
  { isReadonly: true },
])(
  'only clears Populate settings after confirmation: %j',
  (populationSettings) => {
    const { updateActiveItem } = renderSettings(
      'DROPDOWN_LIST',
      false,
      undefined,
      false,
      {},
      {
        fieldSettings: {
          listType: ListTypesEnum.CUSTOM,
          ...populationSettings,
          zendeskTicketFieldId: '123',
        },
      },
    )
    const predetermined = screen.getByRole('radio', {
      name: 'Predetermined lists',
    })
    fireEvent.click(predetermined)
    const dialog = screen.getByRole('dialog', { name: 'Are you sure?' })
    expect(updateActiveItem).not.toHaveBeenCalled()
    expect(predetermined).toHaveProperty('checked', false)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(predetermined).toHaveProperty('checked', false)
    expect(updateActiveItem).not.toHaveBeenCalled()

    fireEvent.click(predetermined)
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Confirm',
      }),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(predetermined).toHaveProperty('checked', true)
    expect(updateActiveItem).toHaveBeenCalledTimes(1)
    expect(updateActiveItem).toHaveBeenCalledWith({
      type: 'Field',
      data: expect.objectContaining({
        fieldSettings: {
          listType: ListTypesEnum.CUSTOM,
          shouldPopulate: false,
          inputFieldIds: [],
          zendeskTicketFieldId: '123',
        },
      }),
    })
  },
)

it('switches to predetermined lists without confirmation when there is nothing to clear', () => {
  const { updateActiveItem } = renderSettings(
    'DROPDOWN_LIST',
    false,
    undefined,
    false,
    {},
    { fieldSettings: { shouldPopulate: false, inputFieldIds: [] } },
  )
  const predetermined = screen.getByRole('radio', {
    name: 'Predetermined lists',
  })
  fireEvent.click(predetermined)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(predetermined).toHaveProperty('checked', true)
  expect(updateActiveItem).not.toHaveBeenCalled()
})

it('disables the radio layout setting in read-only mode', () => {
  const { updateActiveItem } = renderSettings('RADIO_BUTTONS', true)
  const checkbox = screen.getByRole('checkbox', {
    name: 'Birta einn valkost í hverri línu',
  })
  expect(checkbox).toHaveProperty('disabled', true)
  fireEvent.click(checkbox)
  expect(updateActiveItem).not.toHaveBeenCalled()
})

it.each([
  {
    fieldType: 'DROPDOWN_LIST',
    listType: ListTypesEnum.LIST_FROM_URL,
    showsWarning: true,
  },
  {
    fieldType: 'DROPDOWN_LIST',
    listType: ListTypesEnum.COUNTRIES,
    showsWarning: false,
  },
  {
    fieldType: 'RADIO_BUTTONS',
    listType: ListTypesEnum.LIST_FROM_URL,
    showsWarning: false,
  },
])(
  'shows the URL list deprecation warning only for dropdown URL lists ($fieldType, $listType)',
  ({ fieldType, listType, showsWarning }) => {
    renderSettings(
      fieldType,
      false,
      undefined,
      false,
      {},
      {
        fieldSettings: { listType },
      },
    )

    const warning = screen.queryByText(
      'List from URL will be deprecated. Use Populate instead.',
    )
    if (showsWarning) {
      expect(warning?.getAttribute('data-alert-type')).toBe('warning')
    } else {
      expect(warning).toBeNull()
    }
  },
)

it.each(['CHECKBOX', 'RADIO_BUTTONS', 'DROPDOWN_LIST'])(
  'allows a %s dependency parent to join a multiset',
  (fieldType) => {
    const { updateActiveItem } = renderSettings(
      fieldType,
      false,
      undefined,
      false,
      {},
      {
        screenId: 'screen',
        isPartOfMultiset: false,
        list: [{ id: 'option', label: { is: 'Option' } }],
      },
      [
        {
          parentProp: fieldType === 'CHECKBOX' ? 'field' : 'option',
          childProps: ['child'],
        },
      ],
    )
    const checkbox = screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'Part of multiset',
    })
    expect(checkbox.hasAttribute('disabled')).toBe(false)
    fireEvent.click(checkbox)
    expect(checkbox.checked).toBe(true)
    expect(updateActiveItem).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isPartOfMultiset: true }),
      }),
    )
  },
)

it.each([false, true])(
  'prevents enabling multiset only while Populate is checked: %s',
  (shouldPopulate) => {
    renderSettings(
      'TEXTBOX',
      false,
      undefined,
      false,
      {},
      {
        screenId: 'screen',
        isPartOfMultiset: false,
        fieldSettings: { shouldPopulate },
      },
    )
    expect(
      screen.getByRole('checkbox', { name: /^Part of multiset/ }),
    ).toHaveProperty('disabled', shouldPopulate)
    expect(
      Boolean(
        screen.queryByText(
          'Ekki er hægt að nota Populate fyrir reiti í fjölmengi. Slökktu á Populate til að virkja þennan valkost.',
        ),
      ),
    ).toBe(shouldPopulate)
    const checkboxLabel = screen
      .getByRole('checkbox', { name: /^Part of multiset/ })
      .closest('label')
    if (!checkboxLabel) throw new Error('Missing multiset checkbox label')
    expect(
      within(checkboxLabel).queryByText(
        'Ekki er hægt að nota Populate fyrir reiti í fjölmengi. Slökktu á Populate til að virkja þennan valkost.',
      ),
    ).toBeNull()
  },
)

it('allows an existing conflicting multiset setting to be unchecked without clearing Populate', () => {
  const { updateActiveItem } = renderSettings(
    'TEXTBOX',
    false,
    undefined,
    false,
    {},
    {
      screenId: 'screen',
      isPartOfMultiset: true,
      fieldSettings: { shouldPopulate: true },
    },
  )
  const checkbox = screen.getByRole('checkbox', { name: 'Part of multiset' })
  expect(checkbox).toHaveProperty('disabled', false)
  fireEvent.click(checkbox)
  expect(updateActiveItem).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        isPartOfMultiset: false,
        fieldSettings: expect.objectContaining({ shouldPopulate: true }),
      }),
    }),
  )
  expect(checkbox).toHaveProperty('checked', false)
  expect(checkbox).toHaveProperty('disabled', true)
})

it.each([
  ['TEXTBOX', 'zendesk'],
  ['BANK_ACCOUNT', 'service'],
  ['DROPDOWN_LIST', 'service'],
  ['RADIO_BUTTONS', 'service'],
])(
  'allows a field with Populate checked to join a multiset: %s / %s',
  (fieldType, submissionServiceUrl) => {
    renderSettings(
      fieldType,
      false,
      undefined,
      false,
      {},
      {
        screenId: 'screen',
        isPartOfMultiset: false,
        fieldSettings: { shouldPopulate: true },
      },
      [],
      submissionServiceUrl,
    )
    const checkbox = screen.getByRole('checkbox', { name: 'Part of multiset' })
    expect(checkbox).toHaveProperty('disabled', false)
    fireEvent.click(checkbox)
    expect(checkbox).toHaveProperty('checked', true)
    expect(screen.queryByText(/Slökktu á Populate/)).toBeNull()
  },
)

it.each([false, true])(
  'allows multiset checkbox connections unless read-only=%s',
  (isReadOnly) => {
    renderSettings(
      'CHECKBOX',
      isReadOnly,
      undefined,
      false,
      {},
      {
        screenId: 'screen',
        isPartOfMultiset: true,
      },
    )
    expect(
      screen.getByRole('switch', { name: 'Connect' }).hasAttribute('disabled'),
    ).toBe(isReadOnly)
    expect(
      screen
        .getByRole('checkbox', { name: 'Part of multiset' })
        .hasAttribute('disabled'),
    ).toBe(isReadOnly)
  },
)

it.each([
  [FamilyTypes.CHILD, false],
  [FamilyTypes.SPOUSE, true],
  [FamilyTypes.APPLICANT_INFO, true],
  [FamilyTypes.NATIONAL_ID_ESTATE, true],
])('offers multiset membership for %s: %s', (familyType, visible) => {
  renderSettings(
    'FAMILY',
    false,
    undefined,
    false,
    {},
    {
      screenId: 'multi-screen',
      isPartOfMultiset: true,
      fieldSettings: { familyType },
    },
  )

  expect(
    screen.queryByRole('checkbox', { name: 'Part of multiset' }) !== null,
  ).toBe(visible)
})

it.each(['TEXTBOX', 'NUMBERBOX', 'CHECKBOX', 'NATIONAL_ID', 'EMAIL'])(
  'exposes localized editors for populated information and tooltip content for %s',
  (fieldType) => {
    renderSettings(fieldType)
    expect(
      screen.getAllByRole('textbox', { name: 'Information' }),
    ).toHaveLength(1)
    expect(
      screen.getByRole('textbox', { name: 'English information' }),
    ).toBeTruthy()
    expect(screen.getAllByRole('textbox', { name: 'Tooltip' })).toHaveLength(1)
    expect(
      screen.getByRole('textbox', { name: 'English tooltip' }),
    ).toBeTruthy()
  },
)

it.each(['TEXTBOX', 'CHECKBOX'])(
  'hides tooltip and sublabel editors while Populate is enabled for %s',
  (fieldType) => {
    renderSettings(fieldType, false, undefined, false, undefined, {
      fieldSettings: {
        shouldPopulate: true,
        subLabel: { is: 'Populated sublabel', en: 'English sublabel' },
      },
    })
    for (const label of ['Tooltip', 'Sublabel']) {
      expect(screen.queryByRole('switch', { name: label })).toBeNull()
      expect(screen.queryByRole('textbox', { name: label })).toBeNull()
    }
    expect(
      screen.queryByRole('textbox', { name: 'English tooltip' }),
    ).toBeNull()
    expect(
      screen.queryByRole('textbox', { name: 'English sublabel' }),
    ).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Information' })).toBeTruthy()
    if (fieldType === 'CHECKBOX') {
      expect(screen.queryByRole('switch', { name: 'Connect' })).toBeNull()
    }
  },
)

it.each(['MESSAGE', 'BANK_ACCOUNT', 'PHONE_NUMBER'])(
  'omits the tooltip toggle and both inputs for %s without hiding information text',
  (fieldType) => {
    renderSettings(fieldType)

    expect(screen.queryByRole('switch', { name: 'Tooltip' })).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Tooltip' })).toBeNull()
    expect(
      screen.queryByRole('textbox', { name: 'English tooltip' }),
    ).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Information' })).toBeTruthy()
    expect(
      screen.getByRole('textbox', { name: 'English information' }),
    ).toBeTruthy()
  },
)

it.each([false, true])(
  'always shows both message information inputs without a toggle (read-only: %s)',
  (isReadOnly) => {
    renderSettings('MESSAGE', isReadOnly, undefined, false, {})

    expect(screen.queryByRole('switch', { name: 'Information' })).toBeNull()
    expect(screen.getAllByText(/Upplýsingatextinn getur/)).toHaveLength(1)
    for (const name of ['Information', 'English information']) {
      expect(screen.getByRole('textbox', { name })).toHaveProperty(
        'readOnly',
        isReadOnly,
      )
    }
  },
)

it('shows HTML guidance above information inputs only while they are visible', () => {
  renderSettings('TEXTBOX', false, undefined, false, {})

  expect(screen.queryByText(/Upplýsingatextinn getur/)).toBeNull()
  fireEvent.click(screen.getByRole('switch', { name: 'Tooltip' }))
  expect(screen.queryByText(/Upplýsingatextinn getur/)).toBeNull()

  fireEvent.click(screen.getByRole('switch', { name: 'Information' }))
  const guidance = screen.getByText(/Upplýsingatextinn getur/)
  for (const name of ['Information', 'English information']) {
    expect(
      guidance.compareDocumentPosition(screen.getByRole('textbox', { name })) &
        4,
    ).toBe(4)
  }

  fireEvent.click(screen.getByRole('switch', { name: 'Information' }))
  expect(screen.queryByText(/Upplýsingatextinn getur/)).toBeNull()
})

it.each([
  { is: 'Icelandic text', en: '' },
  { is: '', en: 'English text' },
  { is: ' ', en: '\n' },
  null,
  undefined,
])('initializes the content toggles from both languages: %j', (text) => {
  renderSettings('TEXTBOX', false, undefined, false, {
    informationText: text,
    tooltip: text,
  })
  const hasText = Boolean(text?.is?.trim() || text?.en?.trim())
  expect(screen.queryByText(/Upplýsingatextinn getur/) !== null).toBe(hasText)
  for (const label of ['Information', 'Tooltip']) {
    const toggle = screen.getByRole('switch', { name: label })
    expect(toggle).toHaveProperty('checked', hasText)
    expect(toggle).toHaveProperty('disabled', hasText)
    expect(screen.queryByRole('textbox', { name: label }) !== null).toBe(
      hasText,
    )
    expect(
      screen.queryByRole('textbox', {
        name: `English ${label.toLowerCase()}`,
      }) !== null,
    ).toBe(hasText)
  }
})

it.each(['Information', 'Tooltip'])(
  'toggles both %s language inputs independently and prevents disabling populated text',
  (label) => {
    const { controlDispatch } = renderSettings(
      'TEXTBOX',
      false,
      undefined,
      false,
      {
        informationText: { is: '', en: '' },
        tooltip: { is: '', en: '' },
      },
    )
    const toggle = screen.getByRole('switch', { name: label })
    fireEvent.click(toggle)
    expect(toggle).toHaveProperty('checked', true)
    expect(
      screen.getByRole('switch', {
        name: label === 'Information' ? 'Tooltip' : 'Information',
      }),
    ).toHaveProperty('checked', false)
    expect(controlDispatch).not.toHaveBeenCalled()

    for (const name of [label, `English ${label.toLowerCase()}`]) {
      const input = screen.getByRole('textbox', { name })
      fireEvent.change(input, { target: { value: 'Text' } })
      expect(toggle).toHaveProperty('disabled', true)
      expect(toggle).toHaveProperty('checked', true)

      fireEvent.change(input, { target: { value: '' } })
      expect(toggle).toHaveProperty('disabled', false)
      expect(toggle).toHaveProperty('checked', true)
    }

    fireEvent.click(toggle)
    expect(toggle).toHaveProperty('checked', false)
    expect(screen.queryByRole('textbox', { name: label })).toBeNull()
    expect(
      screen.queryByRole('textbox', {
        name: `English ${label.toLowerCase()}`,
      }),
    ).toBeNull()
  },
)

it('disables empty content toggles in read-only forms', () => {
  renderSettings('TEXTBOX', true, undefined, false, {})
  for (const label of ['Information', 'Tooltip']) {
    const toggle = screen.getByRole('switch', { name: label })
    expect(toggle).toHaveProperty('disabled', true)
    expect(screen.queryByRole('textbox', { name: label })).toBeNull()
  }
})

it.each([
  {
    property: 'informationText',
    label: 'Information',
    text: 'Information text',
  },
  { property: 'tooltip', label: 'Tooltip', text: 'Help text' },
  { property: 'subLabel', label: 'Sublabel', text: 'Checkbox text' },
])(
  'edits, translates and saves $property',
  async ({ property, label, text }) => {
    const { controlDispatch, updateActiveItem, setFocus, getTranslation } =
      renderSettings('CHECKBOX', false, { is: 'Checkbox text', en: '' })
    const input = screen.getByRole('textbox', { name: label })
    fireEvent.focus(input)
    expect(setFocus).toHaveBeenCalledWith(text)
    fireEvent.change(input, { target: { value: 'Edited text' } })
    expect(controlDispatch).toHaveBeenCalledWith({
      type: 'CHANGE_FIELD_TEXT',
      payload: {
        property,
        lang: 'is',
        newValue: 'Edited text',
        fieldId: 'field',
      },
    })
    fireEvent.blur(input, { target: { value: 'Edited text' } })
    expect(updateActiveItem).toHaveBeenCalledTimes(1)

    fireEvent.focus(
      screen.getByRole('textbox', { name: `English ${label.toLowerCase()}` }),
    )
    await waitFor(() =>
      expect(controlDispatch).toHaveBeenCalledWith({
        type: 'CHANGE_FIELD_TEXT',
        payload: {
          property,
          lang: 'en',
          newValue: 'Translated text',
          fieldId: 'field',
        },
      }),
    )
    expect(getTranslation).toHaveBeenCalledWith('Edited text')
    expect(updateActiveItem).toHaveBeenLastCalledWith({
      type: 'Field',
      data: expect.objectContaining({
        id: 'field',
        ...(property === 'subLabel'
          ? {
              fieldSettings: expect.objectContaining({
                isLarge: false,
                subLabel: { is: 'Edited text', en: 'Translated text' },
              }),
            }
          : { [property]: { is: 'Edited text', en: 'Translated text' } }),
      }),
    })
  },
)

it.each([
  { is: 'Sublabel', en: '' },
  { is: '', en: 'English sublabel' },
])('preserves sublabel %j when the large style is turned off', (subLabel) => {
  const { updateActiveItem } = renderSettings('CHECKBOX', false, subLabel, true)
  const large = screen.getByRole('checkbox', { name: 'Large checkbox' })
  const toggle = screen.getByRole('switch', { name: 'Sublabel' })

  expect(toggle).toHaveProperty('checked', true)
  expect(toggle).toHaveProperty('disabled', true)
  fireEvent.click(large)

  expect(large).toHaveProperty('checked', false)
  expect(updateActiveItem).toHaveBeenLastCalledWith({
    type: 'Field',
    data: expect.objectContaining({
      fieldSettings: { isLarge: false, subLabel },
    }),
  })
  expect(screen.getByRole('textbox', { name: 'Sublabel' })).toHaveProperty(
    'value',
    subLabel.is,
  )
  expect(
    screen.getByRole('textbox', { name: 'English sublabel' }),
  ).toHaveProperty('value', subLabel.en)
})

it('omits applicant tooltip and information editors', () => {
  renderSettings('APPLICANT')

  expect(screen.queryByRole('textbox', { name: 'Information' })).toBeNull()
  expect(
    screen.queryByRole('textbox', { name: 'English information' }),
  ).toBeNull()
  expect(screen.queryByRole('switch', { name: 'Tooltip' })).toBeNull()
  expect(screen.queryByRole('textbox', { name: 'Tooltip' })).toBeNull()
  expect(screen.queryByRole('textbox', { name: 'English tooltip' })).toBeNull()
})

it.each(['Typed translation', ''])(
  'does not overwrite an English edit made during translation: %j',
  async (value) => {
    const { getTranslation, controlDispatch, updateActiveItem } =
      renderSettings()
    let resolveTranslation!: (value: { translation: string }) => void
    getTranslation.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveTranslation = resolve
        }),
    )
    const input = screen.getByRole('textbox', { name: 'English information' })
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Typed translation' } })
    if (!value) fireEvent.change(input, { target: { value: '' } })
    controlDispatch.mockClear()

    await act(async () =>
      resolveTranslation({ translation: 'Late translation' }),
    )

    expect(input).toHaveProperty('value', value)
    expect(controlDispatch).not.toHaveBeenCalled()
    expect(updateActiveItem).not.toHaveBeenCalled()
  },
)

it('applies and saves a completed translation using the originating field current data after selection changes', async () => {
  const {
    getTranslation,
    controlDispatch,
    updateActiveItem,
    selectOtherField,
    changeOriginalInformation,
  } = renderSettings()
  let resolveTranslation!: (value: { translation: string }) => void
  getTranslation.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveTranslation = resolve
      }),
  )
  fireEvent.focus(screen.getByRole('textbox', { name: 'English information' }))
  act(() => {
    selectOtherField()
    changeOriginalInformation('Current instructions')
  })
  controlDispatch.mockClear()

  await act(async () =>
    resolveTranslation({ translation: 'Original field translation' }),
  )

  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'CHANGE_FIELD_TEXT',
    payload: {
      fieldId: 'field',
      property: 'informationText',
      lang: 'en',
      newValue: 'Original field translation',
    },
  })
  expect(
    screen.getByRole('textbox', { name: 'English information' }),
  ).toHaveProperty('value', '')
  expect(updateActiveItem).toHaveBeenCalledWith({
    type: 'Field',
    data: expect.objectContaining({
      id: 'field',
      informationText: {
        is: 'Current instructions',
        en: 'Original field translation',
      },
    }),
  })
})

it('preserves English edits made after returning to a field with a pending translation', async () => {
  const {
    getTranslation,
    controlDispatch,
    updateActiveItem,
    selectOtherField,
    selectOriginalField,
  } = renderSettings()
  let resolveTranslation!: (value: { translation: string }) => void
  getTranslation.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveTranslation = resolve
      }),
  )
  fireEvent.focus(screen.getByRole('textbox', { name: 'English information' }))
  act(selectOtherField)
  act(selectOriginalField)
  const input = screen.getByRole('textbox', { name: 'English information' })
  fireEvent.change(input, { target: { value: 'User translation' } })
  controlDispatch.mockClear()

  await act(async () => resolveTranslation({ translation: 'Late translation' }))

  expect(input).toHaveProperty('value', 'User translation')
  expect(controlDispatch).not.toHaveBeenCalled()
  expect(updateActiveItem).not.toHaveBeenCalled()
})

it('discards a pending translation when its field is deleted', async () => {
  const {
    getTranslation,
    controlDispatch,
    updateActiveItem,
    selectOtherField,
    removeOriginalField,
  } = renderSettings()
  let resolveTranslation!: (value: { translation: string }) => void
  getTranslation.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveTranslation = resolve
      }),
  )
  fireEvent.focus(screen.getByRole('textbox', { name: 'English information' }))
  act(() => {
    selectOtherField()
    removeOriginalField()
  })
  controlDispatch.mockClear()

  await act(async () => resolveTranslation({ translation: 'Late translation' }))

  expect(controlDispatch).not.toHaveBeenCalled()
  expect(updateActiveItem).not.toHaveBeenCalled()
})

it.each([false, true])(
  'places the large-checkbox setting directly after Required (read-only: %s)',
  (isReadOnly) => {
    const { updateActiveItem } = renderSettings('CHECKBOX', isReadOnly)
    const required = screen.getByRole('checkbox', { name: 'Required' })
    const large = screen.getByRole('checkbox', { name: 'Large checkbox' })
    const checkboxes = screen.getAllByRole('checkbox')
    expect(checkboxes[checkboxes.indexOf(required) + 1]).toBe(large)
    expect(
      screen
        .getByRole('radio', { name: 'Single checkbox' })
        .compareDocumentPosition(large) & 4,
    ).toBe(4)
    expect(large).toHaveProperty('disabled', isReadOnly)
    if (!isReadOnly) {
      fireEvent.click(large)
      expect(updateActiveItem).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            fieldSettings: expect.objectContaining({ isLarge: true }),
          }),
        }),
      )
      expect(required).toHaveProperty('checked', false)
    }
  },
)

it.each([false, true])(
  'places information below the English name and before checkbox mode radios (group: %s)',
  (isCheckboxGroup) => {
    renderSettings('CHECKBOX', false, undefined, false, undefined, {
      fieldSettings: { isCheckboxGroup },
    })
    const englishName = screen.getByRole('textbox', { name: 'English name' })
    const information = screen.getByRole('switch', { name: 'Information' })
    expect(englishName.compareDocumentPosition(information) & 4).toBe(4)
    for (const radio of screen.getAllByRole('radio')) {
      expect(information.compareDocumentPosition(radio) & 4).toBe(4)
    }
  },
)

it.each([false, true])(
  'hides checkbox mode radios while Populate is checked (group: %s)',
  (isCheckboxGroup) => {
    renderSettings('CHECKBOX', false, undefined, false, undefined, {
      fieldSettings: { shouldPopulate: true, isCheckboxGroup },
    })
    expect(screen.queryByRole('radio', { name: 'Single checkbox' })).toBeNull()
    expect(screen.queryByRole('radio', { name: 'Checkbox group' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'List builder' })).toBeNull()
  },
)

it.each(['group', 'populate'])(
  'edits required checkbox rules below Required for %s fields',
  (mode) => {
    const { updateActiveItem } = renderSettings(
      'CHECKBOX',
      false,
      undefined,
      false,
      undefined,
      {
        isRequired: true,
        fieldSettings: {
          isCheckboxGroup: mode === 'group',
          shouldPopulate: mode === 'populate',
        },
      },
    )
    const required = screen.getByRole('checkbox', { name: 'Required' })
    const any = screen.getByRole('radio', { name: 'At least one checkbox' })
    const all = screen.getByRole('radio', { name: 'All checkboxes' })
    const large = screen.getByRole('checkbox', { name: 'Large checkbox' })
    expect(any).toHaveProperty('checked', true)
    expect(all).toHaveProperty('checked', false)
    expect(required.compareDocumentPosition(any) & 4).toBe(4)
    expect(all.compareDocumentPosition(large) & 4).toBe(4)

    fireEvent.click(all)
    expect(all).toHaveProperty('checked', true)
    expect(updateActiveItem).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fieldSettings: expect.objectContaining({
            requireAllCheckboxes: true,
          }),
        }),
      }),
    )
    fireEvent.click(any)
    expect(updateActiveItem).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fieldSettings: expect.objectContaining({
            requireAllCheckboxes: false,
          }),
        }),
      }),
    )
    fireEvent.click(required)
    expect(screen.queryByRole('radio', { name: 'All checkboxes' })).toBeNull()
  },
)

it.each([false, true])(
  'hides checkbox required rules for ordinary single checkboxes (required: %s)',
  (isRequired) => {
    renderSettings('CHECKBOX', false, undefined, false, undefined, {
      isRequired,
    })
    expect(screen.queryByRole('radio', { name: 'All checkboxes' })).toBeNull()
    expect(
      screen.queryByRole('radio', { name: 'At least one checkbox' }),
    ).toBeNull()
  },
)

it('places the checkbox sublabel toggle immediately after the tooltip editor', () => {
  renderSettings('CHECKBOX', false, undefined, false, {})
  const tooltip = screen.getByRole('switch', { name: 'Tooltip' })
  const sublabel = screen.getByRole('switch', { name: 'Sublabel' })
  const switches = screen.getAllByRole('switch')

  expect(switches[switches.indexOf(tooltip) + 1]).toBe(sublabel)
  expect(tooltip.compareDocumentPosition(sublabel) & 4).toBe(4)
  expect(
    sublabel.compareDocumentPosition(
      screen.getByRole('checkbox', { name: 'Large checkbox' }),
    ) & 4,
  ).toBe(4)
})

it('keeps the field names and opens up list editing as soon as group mode is selected', () => {
  const { updateActiveItem, setSelectStatus } = renderSettings('CHECKBOX')
  const single = screen.getByRole('radio', { name: 'Single checkbox' })
  const group = screen.getByRole('radio', { name: 'Checkbox group' })
  expect(single).toHaveProperty('checked', true)
  expect(screen.getByRole('switch', { name: 'Connect' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'List builder' })).toBeNull()

  fireEvent.click(group)

  expect(setSelectStatus).toHaveBeenCalledWith(NavbarSelectStatus.OFF)
  expect(screen.queryByRole('switch', { name: 'Connect' })).toBeNull()
  expect(group).toHaveProperty('checked', true)
  expect(screen.getByRole('textbox', { name: 'Name' })).toBeTruthy()
  expect(screen.getByRole('textbox', { name: 'English name' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'List builder' })).toBeTruthy()
  expect(screen.queryByRole('switch', { name: 'Tooltip' })).toBeNull()
  expect(screen.queryByRole('switch', { name: 'Sublabel' })).toBeNull()
  expect(updateActiveItem).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        fieldSettings: expect.objectContaining({ isCheckboxGroup: true }),
      }),
    }),
  )

  fireEvent.click(single)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('switch', { name: 'Connect' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'List builder' })).toBeNull()
  expect(screen.getByRole('switch', { name: 'Tooltip' })).toBeTruthy()
  expect(screen.getByRole('switch', { name: 'Sublabel' })).toBeTruthy()
})

it('requires confirmation before removing field-parent dependencies when switching to group mode', () => {
  const { updateActiveItem, controlDispatch, setSelectStatus } = renderSettings(
    'CHECKBOX',
    false,
    undefined,
    false,
    undefined,
    { list: [{ id: 'option' }] },
    [
      { parentProp: 'field', childProps: ['child'] },
      { parentProp: 'option', childProps: ['option-child'] },
      { parentProp: 'incoming', childProps: ['field'] },
    ],
  )
  const group = screen.getByRole('radio', { name: 'Checkbox group' })
  fireEvent.click(group)
  const dialog = screen.getByRole('dialog', { name: 'Are you sure?' })
  expect(
    within(dialog).getByText(
      'Switching removes dependencies where this field is the parent. Continue?',
    ),
  ).toBeTruthy()
  expect(screen.getByRole('radio', { name: 'Single checkbox' })).toHaveProperty(
    'checked',
    true,
  )
  expect(screen.getByRole('switch', { name: 'Connect' })).toBeTruthy()
  expect(updateActiveItem).not.toHaveBeenCalled()
  expect(controlDispatch).not.toHaveBeenCalled()
  expect(setSelectStatus).not.toHaveBeenCalled()

  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(updateActiveItem).not.toHaveBeenCalled()
  expect(group).toHaveProperty('checked', false)

  fireEvent.click(group)
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }),
  )
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(group).toHaveProperty('checked', true)
  expect(screen.queryByRole('switch', { name: 'Connect' })).toBeNull()
  expect(updateActiveItem).toHaveBeenCalledTimes(1)
  expect(updateActiveItem).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        list: [{ id: 'option' }],
        fieldSettings: expect.objectContaining({ isCheckboxGroup: true }),
      }),
    }),
  )
})

it('switches to group mode without confirmation for incoming or option-parent dependencies', () => {
  const { updateActiveItem } = renderSettings(
    'CHECKBOX',
    false,
    undefined,
    false,
    undefined,
    { list: [{ id: 'option' }] },
    [
      { parentProp: 'incoming', childProps: ['field'] },
      { parentProp: 'option', childProps: ['child'] },
    ],
  )
  const group = screen.getByRole('radio', { name: 'Checkbox group' })
  fireEvent.click(group)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(group).toHaveProperty('checked', true)
  expect(updateActiveItem).toHaveBeenCalledTimes(1)
})

it('requires confirmation before removing checkbox-group options when switching to single mode', () => {
  const { updateActiveItem, controlDispatch } = renderSettings(
    'CHECKBOX',
    false,
    undefined,
    false,
    undefined,
    {
      fieldSettings: { isCheckboxGroup: true },
      list: [{ id: 'first' }, { id: 'second' }],
    },
  )
  const single = screen.getByRole('radio', { name: 'Single checkbox' })
  fireEvent.click(single)
  const dialog = screen.getByRole('dialog', { name: 'Are you sure?' })
  expect(
    within(dialog).getByText(
      'Switching removes all list items and their parent dependencies. Continue?',
    ),
  ).toBeTruthy()
  expect(screen.getByRole('radio', { name: 'Checkbox group' })).toHaveProperty(
    'checked',
    true,
  )
  expect(updateActiveItem).not.toHaveBeenCalled()
  expect(controlDispatch).not.toHaveBeenCalled()

  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(updateActiveItem).not.toHaveBeenCalled()
  expect(screen.getByRole('radio', { name: 'Checkbox group' })).toHaveProperty(
    'checked',
    true,
  )

  fireEvent.click(single)
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }),
  )
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(single).toHaveProperty('checked', true)
  expect(updateActiveItem).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        list: [],
        fieldSettings: expect.objectContaining({ isCheckboxGroup: false }),
      }),
    }),
  )
})

it('closes the checkbox-group confirmation when another field becomes active', () => {
  const { selectOtherField, updateActiveItem } = renderSettings(
    'CHECKBOX',
    false,
    undefined,
    false,
    undefined,
    { fieldSettings: { isCheckboxGroup: true }, list: [{ id: 'first' }] },
  )
  fireEvent.click(screen.getByRole('radio', { name: 'Single checkbox' }))
  expect(screen.getByRole('dialog')).toBeTruthy()
  act(() => selectOtherField())
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(updateActiveItem).not.toHaveBeenCalled()
  expect(screen.getByRole('radio', { name: 'Checkbox group' })).toHaveProperty(
    'checked',
    true,
  )
})

it('does not offer destructive checkbox mode changes in read-only mode', () => {
  const { updateActiveItem } = renderSettings(
    'CHECKBOX',
    true,
    undefined,
    false,
    undefined,
    { fieldSettings: { isCheckboxGroup: true }, list: [{ id: 'first' }] },
  )
  const single = screen.getByRole('radio', { name: 'Single checkbox' })
  expect(single).toHaveProperty('disabled', true)
  fireEvent.click(single)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(updateActiveItem).not.toHaveBeenCalled()
})

it.each([false, true])(
  'shows both empty sublabel inputs only when toggled on (large: %s)',
  (isLarge) => {
    const { controlDispatch } = renderSettings(
      'CHECKBOX',
      false,
      undefined,
      isLarge,
    )
    const large = screen.getByRole('checkbox', { name: 'Large checkbox' })
    const toggle = screen.getByRole('switch', { name: 'Sublabel' })
    const labels = ['Sublabel', 'English sublabel']

    for (const name of labels) {
      expect(screen.queryByRole('textbox', { name })).toBeNull()
    }
    fireEvent.click(toggle)
    for (const name of labels) {
      expect(screen.getByRole('textbox', { name })).toHaveProperty('value', '')
    }
    fireEvent.click(toggle)
    for (const name of labels) {
      expect(screen.queryByRole('textbox', { name })).toBeNull()
    }
    expect(large).toHaveProperty('checked', isLarge)
    expect(controlDispatch).not.toHaveBeenCalled()
  },
)

it('keeps content editors read-only without translating on focus', () => {
  const { getTranslation } = renderSettings('TEXTBOX', true)
  for (const name of [
    'Information',
    'English information',
    'Tooltip',
    'English tooltip',
  ]) {
    const input = screen.getByRole('textbox', { name })
    expect(input.hasAttribute('readonly')).toBe(true)
    fireEvent.focus(input)
  }
  expect(getTranslation).not.toHaveBeenCalled()
})
