import {
  FormSystemDependency,
  FormSystemField,
  FormSystemFieldSettings,
} from '@island.is/api/schema'
import {
  AssetTypes,
  FieldTypesEnum,
  ListTypesEnum,
} from '@island.is/form-system/enums'
import {
  Accordion,
  AccordionItem,
  Checkbox,
  Input,
  ToggleSwitchCheckbox,
} from '@island.is/island-ui/core'
import { expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ComponentProps, ReactNode, useContext, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ControlContext } from '../../../../context/ControlContext'
import { ActiveItem } from '../../../../lib/utils/interfaces'
import { MainContent } from '../../MainContent'
import { FieldContent } from './FieldContent'

jest.mock('@island.is/form-system/ui', () => ({
  ...jest.requireActual<typeof import('@island.is/form-system/enums')>(
    '@island.is/form-system/enums',
  ),
  m: {
    areYouSure: { defaultMessage: 'Are you sure?' },
    cancel: { defaultMessage: 'Cancel' },
    confirm: { defaultMessage: 'Confirm' },
    clearPopulationDependenciesConfirm: {
      defaultMessage:
        'Enabling Populate removes all field-parent dependencies.',
    },
    clearCheckboxListPopulationConfirm: {
      defaultMessage:
        'Enabling Populate removes all checkbox list items and their connections.',
    },
  },
}))
jest.mock('react-intl', () => ({
  useIntl: () => ({
    formatMessage: (message?: { defaultMessage?: string }) =>
      message?.defaultMessage ?? 'Name',
  }),
}))
jest.mock('../ApplicantLoginTabs/ApplicantLoginTabs', () => ({
  ApplicantLoginTabs: () => null,
}))
jest.mock('../BaseSettings/BaseSettings', () => ({ BaseSettings: () => null }))
jest.mock('../Completed/Completed', () => ({ Completed: () => null }))
jest.mock('../Lifetime/Lifetime', () => ({ Lifetime: () => null }))
jest.mock('../Payment/Payment', () => ({ Payment: () => null }))
jest.mock('../Premises/Premises', () => ({ Premises: () => null }))
jest.mock('../PreviewStepOrGroup/PreviewStepOrGroup', () => ({
  PreviewStepOrGroup: () => null,
}))
jest.mock('../RelevantParties/RelevantParties', () => ({
  RelevantParties: () => null,
}))
jest.mock('../Urls/Urls', () => ({ Urls: () => null }))
jest.mock('../Deadline/Deadline', () => ({ Deadline: () => null }))
jest.mock('../ValidationExamples', () => ({
  ValidationExamples: () => <span>Validation examples</span>,
}))
jest.mock('@island.is/island-ui/core', () => {
  const React = jest.requireActual<typeof import('react')>('react')
  const AccordionContext = React.createContext({
    toggledId: '',
    setToggledId: (_id: string): void => undefined,
  })
  return {
    Accordion: ({
      children,
      singleExpand = true,
    }: ComponentProps<typeof Accordion>) => {
      const [toggledId, setToggledId] = React.useState('')
      return (
        <div data-testid="accordion">
          {singleExpand ? (
            <AccordionContext.Provider value={{ toggledId, setToggledId }}>
              {children}
            </AccordionContext.Provider>
          ) : (
            children
          )}
        </div>
      )
    },
    AccordionItem: ({
      id,
      label,
      expanded,
      onToggle,
      startExpanded,
      children,
    }: ComponentProps<typeof AccordionItem>) => {
      const React = jest.requireActual<typeof import('react')>('react')
      const [expandedFallback, setExpandedFallback] = React.useState(false)
      React.useEffect(() => {
        if (startExpanded && expanded === undefined) {
          setExpandedFallback(true)
        }
      }, [startExpanded, expanded])
      const { toggledId, setToggledId } = React.useContext(AccordionContext)
      const isExpanded =
        toggledId && toggledId !== id ? false : expanded ?? expandedFallback
      return (
        <div>
          <button
            aria-controls={id}
            aria-expanded={isExpanded}
            onClick={() => {
              if (!isExpanded) setToggledId(id)
              onToggle
                ? onToggle(!isExpanded)
                : setExpandedFallback(!isExpanded)
            }}
          >
            {label}
          </button>
          <div id={id}>{children}</div>
        </div>
      )
    },
    Box: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    Stack: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    GridRow: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    GridColumn: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
    Button: ({
      children,
      disabled,
      onClick,
    }: {
      children: ReactNode
      disabled?: boolean
      onClick: () => void
    }) => (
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
    Checkbox: ({
      label,
      large,
      subLabel,
      ariaLabel,
      checked,
      disabled,
      onChange,
    }: ComponentProps<typeof Checkbox>) => (
      <label>
        <input
          type="checkbox"
          aria-label={ariaLabel}
          checked={checked}
          disabled={disabled}
          onChange={onChange}
        />
        {label}
        {large && subLabel && <span>{subLabel}</span>}
      </label>
    ),
    Divider: () => null,
    Input: ({
      label,
      name,
      value,
      readOnly,
      placeholder,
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
          placeholder={placeholder}
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
        />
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
          checked={checked}
          disabled={disabled}
          onChange={() => onChange(!checked)}
        />
        {label}
      </label>
    ),
  }
})
jest.mock('../../MainContent.css', () => ({ identifierToggle: 'toggle' }))
jest.mock('../Preview/Preview', () => ({
  Preview: ({ populationEnabled }: { populationEnabled?: boolean }) => (
    <div
      data-testid="inline-preview"
      data-population-enabled={populationEnabled}
    >
      Preview content
    </div>
  ),
}))
jest.mock('./components/BaseInput', () => ({ BaseInput: () => null }))
jest.mock('./components/PopulationExamples', () => ({
  PopulationExamples: () => <span>Population examples</span>,
}))
jest.mock('./components/FieldSettings/FieldSettings', () => ({
  FieldSettings: ({
    onDropdownModeChange,
  }: {
    onDropdownModeChange: (isPredetermined: boolean) => void
  }) => (
    <>
      <button onClick={() => onDropdownModeChange(true)}>
        Use predetermined list
      </button>
      <button onClick={() => onDropdownModeChange(false)}>
        Use custom list
      </button>
    </>
  ),
}))
jest.mock('./components/FieldSettings/components/ToggleConnection', () => ({
  ToggleConnection: () => (
    <span>Velja reiti af fyrri skjám til að senda svör með beiðni</span>
  ),
}))
jest.mock('./components/ListBuilder/ListBuilder', () => ({
  ListBuilder: () => null,
}))
jest.mock('./components/PaymentField/PaymentField', () => ({
  PaymentField: () => null,
}))
const renderFieldContent = (
  shouldPopulate = false,
  isReadOnly = false,
  zendeskSettings?: Pick<
    FormSystemFieldSettings,
    'zendeskIsCustomField' | 'zendeskCustomFieldId'
  >,
  initialExpanded: { preview?: boolean; identifier?: boolean } = {},
  field?: Pick<FormSystemField, 'fieldType' | 'fieldSettings'> &
    Partial<Pick<FormSystemField, 'isPartOfMultiset' | 'list'>>,
  isMulti = false,
  dependencies: FormSystemDependency[] = [],
) => {
  const controlDispatch = jest.fn()
  const updateActiveItem = jest.fn()
  const setSelectStatus = jest.fn()
  const TestFieldContent = ({
    fieldId = 'field',
    populateEnabled = shouldPopulate,
  }: {
    fieldId?: string
    populateEnabled?: boolean
  }) => {
    const context = useContext(ControlContext)
    const [fieldPreviewEnabled, setFieldPreviewEnabled] = useState(
      initialExpanded.preview ?? false,
    )
    const [identifierExpanded, setIdentifierExpanded] = useState(
      initialExpanded.identifier ?? false,
    )
    const [identifierEditingEnabled, setIdentifierEditingEnabled] =
      useState(false)
    return (
      <ControlContext.Provider
        value={{
          ...context,
          controlDispatch,
          updateActiveItem,
          setSelectStatus,
          control: {
            ...context.control,
            isReadOnly,
            form: {
              ...context.control.form,
              submissionServiceUrl: zendeskSettings ? 'zendesk' : 'service',
              screens: [{ id: 'screen', sectionId: 'section', isMulti }],
              dependencies,
            },
            activeItem: {
              ...context.control.activeItem,
              type: 'Field',
              data: {
                id: fieldId,
                identifier: 'saved-identifier',
                screenId: 'screen',
                name: { is: 'Field' },
                fieldType: field?.fieldType ?? FieldTypesEnum.TEXTBOX,
                isRequired: false,
                isPartOfMultiset: field?.isPartOfMultiset ?? false,
                list: field?.list,
                fieldSettings: {
                  ...field?.fieldSettings,
                  shouldPopulate: populateEnabled,
                  ...zendeskSettings,
                },
              },
            },
          },
        }}
      >
        <FieldContent
          identifierEditingEnabled={identifierEditingEnabled}
          setIdentifierEditingEnabled={setIdentifierEditingEnabled}
          fieldPreviewEnabled={fieldPreviewEnabled}
          setFieldPreviewEnabled={setFieldPreviewEnabled}
          identifierExpanded={identifierExpanded}
          setIdentifierExpanded={setIdentifierExpanded}
        />
      </ControlContext.Provider>
    )
  }

  const { rerender } = render(<TestFieldContent />)
  return {
    controlDispatch,
    updateActiveItem,
    setSelectStatus,
    initialMarkup: () => renderToStaticMarkup(<TestFieldContent />),
    selectField: (fieldId: string, populateEnabled = shouldPopulate) =>
      rerender(
        <TestFieldContent
          fieldId={fieldId}
          populateEnabled={populateEnabled}
        />,
      ),
  }
}

it.each(['Cancel', 'Confirm'])(
  'requires confirmation before enabling Populate on a dependency parent (%s)',
  (action) => {
    const { controlDispatch, updateActiveItem, setSelectStatus } =
      renderFieldContent(
        false,
        false,
        undefined,
        {},
        { fieldType: FieldTypesEnum.CHECKBOX },
        false,
        [{ parentProp: 'field', childProps: ['child'] }],
      )
    const populate = screen.getByRole('checkbox', {
      name: 'Sækja gögn þegar skjár opnast (POPULATE)',
    })
    fireEvent.click(populate)
    const dialog = screen.getByRole('dialog', { name: 'Are you sure?' })
    expect(
      within(dialog).getByText(
        'Enabling Populate removes all field-parent dependencies.',
      ),
    ).toBeTruthy()
    expect(populate).toHaveProperty('checked', false)
    expect(controlDispatch).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: action }))
    expect(screen.queryByRole('dialog')).toBeNull()
    if (action === 'Confirm') {
      expect(controlDispatch).toHaveBeenCalledTimes(1)
      expect(controlDispatch).toHaveBeenCalledWith({
        type: 'SET_ANY_FIELD_SETTING',
        payload: {
          property: 'shouldPopulate',
          value: true,
          update: updateActiveItem,
        },
      })
      expect(setSelectStatus).toHaveBeenCalledTimes(1)
    } else {
      expect(controlDispatch).not.toHaveBeenCalled()
      expect(setSelectStatus).not.toHaveBeenCalled()
    }
  },
)

it.each(['Cancel', 'Confirm'])(
  'keeps Populate available for checkbox lists and confirms their removal (%s)',
  (action) => {
    const { controlDispatch, updateActiveItem } = renderFieldContent(
      false,
      false,
      undefined,
      {},
      {
        fieldType: FieldTypesEnum.CHECKBOX,
        fieldSettings: { isCheckboxGroup: true },
        list: [{ id: 'option', label: { is: 'Option' } }],
      },
      false,
      [{ parentProp: 'option', childProps: ['child'] }],
    )
    expect(screen.getByRole('button', { name: 'Populate' })).toBeTruthy()
    const populate = screen.getByRole('checkbox', {
      name: 'Sækja gögn þegar skjár opnast (POPULATE)',
    })
    expect(populate).toHaveProperty('disabled', false)
    fireEvent.click(populate)
    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByText(
        'Enabling Populate removes all checkbox list items and their connections.',
      ),
    ).toBeTruthy()
    expect(populate).toHaveProperty('checked', false)
    expect(controlDispatch).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: action }))
    expect(screen.queryByRole('dialog')).toBeNull()
    if (action === 'Confirm') {
      expect(controlDispatch).toHaveBeenCalledWith({
        type: 'SET_ANY_FIELD_SETTING',
        payload: {
          property: 'shouldPopulate',
          value: true,
          update: updateActiveItem,
        },
      })
    } else expect(controlDispatch).not.toHaveBeenCalled()
  },
)

it('confirms removal of checkbox list items even without dependencies', () => {
  renderFieldContent(
    false,
    false,
    undefined,
    {},
    {
      fieldType: FieldTypesEnum.CHECKBOX,
      fieldSettings: { isCheckboxGroup: true },
      list: [{ id: 'option' }],
    },
  )
  fireEvent.click(
    screen.getByRole('checkbox', {
      name: 'Sækja gögn þegar skjár opnast (POPULATE)',
    }),
  )
  expect(screen.getByRole('dialog')).toBeTruthy()
})

it('clears the pending Populate confirmation when selecting another field', () => {
  const { selectField, controlDispatch } = renderFieldContent(
    false,
    false,
    undefined,
    {},
    undefined,
    false,
    [{ parentProp: 'field', childProps: ['child'] }],
  )
  fireEvent.click(
    screen.getByRole('checkbox', {
      name: 'Sækja gögn þegar skjár opnast (POPULATE)',
    }),
  )
  expect(screen.getByRole('dialog')).toBeTruthy()
  selectField('other-field')
  selectField('field')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(controlDispatch).not.toHaveBeenCalled()
})

it('does not prompt when the field is only a dependency target', () => {
  const { controlDispatch } = renderFieldContent(
    false,
    false,
    undefined,
    {},
    undefined,
    false,
    [{ parentProp: 'other-parent', childProps: ['field'] }],
  )
  fireEvent.click(
    screen.getByRole('checkbox', {
      name: 'Sækja gögn þegar skjár opnast (POPULATE)',
    }),
  )
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(controlDispatch).toHaveBeenCalledWith(
    expect.objectContaining({
      payload: expect.objectContaining({
        property: 'shouldPopulate',
        value: true,
      }),
    }),
  )
})

it('hides Populate while choosing a predetermined dropdown list', () => {
  const { selectField } = renderFieldContent(
    false,
    false,
    undefined,
    { preview: true },
    { fieldType: FieldTypesEnum.DROPDOWN_LIST },
  )
  expect(screen.getByRole('button', { name: 'Populate' })).toBeTruthy()

  fireEvent.click(
    screen.getByRole('button', { name: 'Use predetermined list' }),
  )
  expect(screen.queryByRole('button', { name: 'Populate' })).toBeNull()
  expect(screen.getByTestId('inline-preview').dataset.populationEnabled).toBe(
    'false',
  )

  fireEvent.click(screen.getByRole('button', { name: 'Use custom list' }))
  expect(screen.getByRole('button', { name: 'Populate' })).toBeTruthy()

  fireEvent.click(
    screen.getByRole('button', { name: 'Use predetermined list' }),
  )
  selectField('other-field')
  selectField('field')
  expect(screen.getByRole('button', { name: 'Populate' })).toBeTruthy()
})

it('hides Populate on a saved predetermined dropdown even with stale settings', () => {
  renderFieldContent(
    true,
    false,
    undefined,
    {},
    {
      fieldType: FieldTypesEnum.DROPDOWN_LIST,
      fieldSettings: { listType: ListTypesEnum.COUNTRIES },
    },
  )
  expect(screen.queryByRole('button', { name: 'Populate' })).toBeNull()
})

const renderMainContent = (
  isReadOnly = false,
  submissionServiceUrl: string | null = 'service',
  shouldValidate = false,
) => {
  const controlDispatch = jest.fn()
  const updateActiveItem = jest.fn()
  const TestMainContent = ({ activeItem }: { activeItem: ActiveItem }) => {
    const context = useContext(ControlContext)
    return (
      <ControlContext.Provider
        value={{
          ...context,
          controlDispatch,
          updateActiveItem,
          setFocus: jest.fn(),
          control: {
            ...context.control,
            isReadOnly,
            form: { ...context.control.form, submissionServiceUrl },
            activeItem,
          },
        }}
      >
        <MainContent
          onPreviewScreen={jest.fn()}
          applicantNames={{
            getName: () => ({ is: '', en: '' }),
            setName: jest.fn(),
            saveName: jest.fn(),
            waitForSaves: () => undefined,
          }}
          openPreview={false}
          setOpenPreview={jest.fn()}
        />
      </ControlContext.Provider>
    )
  }
  const screenItem = {
    type: 'Screen' as const,
    data: {
      id: 'screen',
      sectionId: 'section',
      identifier: 'screen-identifier',
      shouldValidate,
    },
  }
  const { rerender } = render(<TestMainContent activeItem={screenItem} />)
  return {
    controlDispatch,
    updateActiveItem,
    selectItem: (activeItem: ActiveItem) =>
      rerender(<TestMainContent activeItem={activeItem} />),
    screenItem,
  }
}

it('shares the identifier accordion state between screens and fields without changing settings', () => {
  const { selectItem, screenItem, controlDispatch, updateActiveItem } =
    renderMainContent()
  const identifierToggle = () =>
    screen.getByRole('button', { name: 'Identifier' })
  expect(identifierToggle().getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(identifierToggle())
  expect(identifierToggle().getAttribute('aria-expanded')).toBe('true')
  selectItem({
    type: 'Screen',
    data: { id: 'second-screen', identifier: 'second-identifier' },
  })
  expect(identifierToggle().getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByRole('textbox', { name: 'identifier' })).toHaveProperty(
    'value',
    'second-identifier',
  )
  selectItem({
    type: 'Field',
    data: {
      id: 'field',
      screenId: 'screen',
      fieldType: FieldTypesEnum.TEXTBOX,
      fieldSettings: {},
    },
  })
  expect(identifierToggle().getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(identifierToggle())
  selectItem(screenItem)
  expect(identifierToggle().getAttribute('aria-expanded')).toBe('false')
  expect(controlDispatch).not.toHaveBeenCalled()
  expect(updateActiveItem).not.toHaveBeenCalled()
})

it.each([false, true])(
  'preserves screen identifier editing restrictions with readOnly=%s',
  (isReadOnly) => {
    const { controlDispatch, updateActiveItem } = renderMainContent(isReadOnly)
    fireEvent.click(screen.getByRole('button', { name: 'Identifier' }))
    const input = screen.getByRole('textbox', {
      name: 'identifier',
    }) as HTMLInputElement
    const toggle = screen.getByRole('checkbox', {
      name: 'Gera breytingu á identifier (má vera textastrengur)',
    }) as HTMLInputElement
    expect(input.value).toBe('screen-identifier')
    expect(input.readOnly).toBe(true)
    expect(toggle.disabled).toBe(isReadOnly)
    if (!isReadOnly) {
      fireEvent.click(toggle)
      expect(input.readOnly).toBe(false)
      fireEvent.change(input, { target: { value: 'new-identifier' } })
      expect(controlDispatch).toHaveBeenCalledWith({
        type: 'CHANGE_IDENTIFIER',
        payload: { newValue: 'new-identifier' },
      })
      fireEvent.blur(input)
      expect(updateActiveItem).toHaveBeenCalledTimes(1)
    }
  },
)

it('does not show the screen identifier accordion for Zendesk forms', () => {
  renderMainContent(false, 'zendesk')
  expect(screen.queryByRole('button', { name: 'Identifier' })).toBeNull()
})

it.each([false, true])(
  'keeps validation settings and connections inside Validate with shouldValidate=%s',
  (shouldValidate) => {
    const { controlDispatch, updateActiveItem, selectItem, screenItem } =
      renderMainContent(false, 'service', shouldValidate)
    const toggle = screen.getByRole('button', { name: 'Validate' })
    expect(toggle.getAttribute('aria-expanded')).toBe(String(shouldValidate))
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe(String(!shouldValidate))
    if (shouldValidate) fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    const content = document.getElementById(
      toggle.getAttribute('aria-controls') ?? '',
    )
    if (!content) throw new Error('Missing validation accordion content')
    const checkbox = within(content).getByRole('checkbox')
    expect(checkbox).toHaveProperty('checked', shouldValidate)
    expect(
      Boolean(
        within(content).queryByText(
          'Velja reiti af fyrri skjám til að senda svör með beiðni',
        ),
      ),
    ).toBe(shouldValidate)
    expect(within(content).getByText('Validation examples')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Identifier' }))
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(controlDispatch).not.toHaveBeenCalled()
    expect(updateActiveItem).not.toHaveBeenCalled()
    fireEvent.click(checkbox)
    expect(controlDispatch).toHaveBeenCalledWith({
      type: 'TOGGLE_SHOULD_VALIDATE',
      payload: { checked: !shouldValidate, update: updateActiveItem },
    })
    selectItem({
      ...screenItem,
      data: {
        ...screenItem.data,
        id: 'next-screen',
        shouldValidate: !shouldValidate,
      },
    })
    expect(
      screen
        .getByRole('button', { name: 'Validate' })
        .getAttribute('aria-expanded'),
    ).toBe(String(!shouldValidate))
    selectItem(screenItem)
    expect(
      screen
        .getByRole('button', { name: 'Validate' })
        .getAttribute('aria-expanded'),
    ).toBe(String(shouldValidate))
  },
)

it('preserves read-only validation settings inside the accordion', () => {
  renderMainContent(true, 'service', true)
  expect(
    screen
      .getByRole('button', { name: 'Validate' })
      .getAttribute('aria-expanded'),
  ).toBe('true')
  const content = document.getElementById('screen-validate-screen')
  if (!content) throw new Error('Missing validation accordion content')
  expect(within(content).getByRole('checkbox')).toHaveProperty('disabled', true)
  expect(within(content).getByText('Validation examples')).toBeTruthy()
})

it('keeps screen validation examples when validation is unchecked', () => {
  const { selectItem, screenItem } = renderMainContent(false, 'service', true)
  expect(screen.getByText('Validation examples')).toBeTruthy()
  selectItem({
    ...screenItem,
    data: { ...screenItem.data, shouldValidate: false },
  })
  expect(screen.getByText('Validation examples')).toBeTruthy()
})

it.each([null, '', '   '])(
  'shows both service types for submission URL %p',
  (url) => {
    const { selectItem } = renderMainContent(false, url, true)
    expect(screen.getByRole('button', { name: 'Validate' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Identifier' })).toBeTruthy()

    selectItem({
      type: 'Field',
      data: {
        id: 'field',
        screenId: 'screen',
        fieldType: FieldTypesEnum.TEXTBOX,
        fieldSettings: { shouldPopulate: true },
      },
    })
    expect(screen.getByRole('button', { name: 'Populate' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Identifier' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Zendesk' })).toBeTruthy()
  },
)

it('hides Validate for Zendesk even if screen validation was enabled', () => {
  renderMainContent(false, 'zendesk', true)
  expect(screen.queryByRole('button', { name: 'Validate' })).toBeNull()
})

it.each([false, true])(
  'initializes the population accordion and its request connections from shouldPopulate=%s',
  (shouldPopulate) => {
    const { controlDispatch } = renderFieldContent(shouldPopulate)
    const toggle = screen.getByRole('button', { name: 'Populate' })
    expect(toggle.getAttribute('aria-expanded')).toBe(String(shouldPopulate))
    const content = document.getElementById(
      toggle.getAttribute('aria-controls') ?? '',
    )
    if (!content) throw new Error('Missing population accordion content')
    expect(
      within(content).getByRole('checkbox', {
        name: 'Sækja gögn þegar skjár opnast (POPULATE)',
      }),
    ).toHaveProperty('checked', shouldPopulate)
    expect(
      Boolean(
        within(content).queryByText(
          'Velja reiti af fyrri skjám til að senda svör með beiðni',
        ),
      ),
    ).toBe(shouldPopulate)
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe(String(!shouldPopulate))
    expect(controlDispatch).not.toHaveBeenCalled()
  },
)

it('toggles POPULATE when clicking its visible label', () => {
  const { controlDispatch, updateActiveItem } = renderFieldContent()
  const label = 'Sækja gögn þegar skjár opnast (POPULATE)'

  fireEvent.click(screen.getByRole('button', { name: 'Populate' }))
  fireEvent.click(screen.getByText(label))
  expect(controlDispatch).toHaveBeenCalledTimes(1)
  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'SET_ANY_FIELD_SETTING',
    payload: {
      property: 'shouldPopulate',
      value: true,
      update: updateActiveItem,
    },
  })
})

it.each([
  [FieldTypesEnum.NATIONAL_ID, false, false],
  [FieldTypesEnum.TEXTBOX, true, false],
  [FieldTypesEnum.NATIONAL_ID, true, true],
  [FieldTypesEnum.EMAIL, true, true],
  [FieldTypesEnum.PHONE_NUMBER, true, true],
  [FieldTypesEnum.ISK_NUMBERBOX, true, true],
  [FieldTypesEnum.EMAIL, false, false],
  [FieldTypesEnum.PHONE_NUMBER, false, false],
  [FieldTypesEnum.ISK_NUMBERBOX, false, false],
])(
  'shows the read-only checkbox for %s with Populate=%s: %s',
  (fieldType, shouldPopulate, visible) => {
    renderFieldContent(shouldPopulate, false, undefined, {}, { fieldType })
    if (!shouldPopulate) {
      fireEvent.click(screen.getByRole('button', { name: 'Populate' }))
    }

    expect(
      Boolean(
        screen.queryByRole('checkbox', {
          name: 'Ekki hægt að breyta gildi reits (readonly)',
        }),
      ),
    ).toBe(visible)
  },
)

it.each([false, true])(
  'saves the national ID read-only setting (was %s)',
  (isReadonly) => {
    const { controlDispatch, updateActiveItem } = renderFieldContent(
      true,
      false,
      undefined,
      {},
      { fieldType: FieldTypesEnum.NATIONAL_ID, fieldSettings: { isReadonly } },
    )
    const checkbox = screen.getByRole('checkbox', {
      name: 'Ekki hægt að breyta gildi reits (readonly)',
    })

    expect(checkbox).toHaveProperty('checked', isReadonly)
    fireEvent.click(checkbox)
    expect(controlDispatch).toHaveBeenCalledWith({
      type: 'SET_FIELD_SETTINGS',
      payload: {
        property: 'isReadonly',
        value: !isReadonly,
        update: updateActiveItem,
      },
    })
  },
)

it('opens and closes the inline preview in an accordion without a preview checkbox', () => {
  const { controlDispatch } = renderFieldContent()
  expect(screen.queryByRole('checkbox', { name: 'Sjá sýnishorn' })).toBeNull()
  const toggle = screen.getByRole('button', { name: 'Sýnishorn' })
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByTestId('inline-preview')).toBeNull()
  fireEvent.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  const content = document.getElementById(
    toggle.getAttribute('aria-controls') ?? '',
  )
  if (!content) throw new Error('Missing preview accordion content')
  expect(within(content).getByTestId('inline-preview')).toBeTruthy()
  fireEvent.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByTestId('inline-preview')).toBeNull()
  expect(controlDispatch).not.toHaveBeenCalled()
})

it.each([false, true])(
  'gives each field settings accordion its own separate container for Zendesk=%s',
  (isZendesk) => {
    renderFieldContent(
      false,
      false,
      isZendesk ? { zendeskIsCustomField: false } : undefined,
    )
    const labels = isZendesk
      ? ['Sýnishorn', 'Zendesk']
      : ['Populate', 'Sýnishorn', 'Identifier']
    const containers = labels.map((label) =>
      screen
        .getByRole('button', { name: label })
        .closest('[data-testid="accordion"]'),
    )
    expect(containers.every((container) => container !== null)).toBe(true)
    expect(new Set(containers).size).toBe(labels.length)
    expect(screen.getAllByTestId('accordion')).toHaveLength(labels.length)
  },
)

it('contains the identifier and editing toggle in a separate collapsed accordion', () => {
  const { controlDispatch, updateActiveItem } = renderFieldContent()
  const toggle = screen.getByRole('button', { name: 'Identifier' })
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  const content = document.getElementById(
    toggle.getAttribute('aria-controls') ?? '',
  )
  if (!content) throw new Error('Missing identifier accordion content')
  const input = within(content).getByRole('textbox', { name: 'identifier' })
  expect(input).toHaveProperty('value', 'saved-identifier')
  expect(input).toHaveProperty('readOnly', true)
  fireEvent.click(
    within(content).getByRole('checkbox', {
      name: 'Gera breytingu á identifier (má vera textastrengur)',
    }),
  )
  expect(input).toHaveProperty('readOnly', false)
  fireEvent.change(input, { target: { value: 'new-identifier' } })
  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'CHANGE_IDENTIFIER',
    payload: { newValue: 'new-identifier' },
  })
  fireEvent.blur(input)
  expect(updateActiveItem).toHaveBeenCalledTimes(1)
  fireEvent.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
})

it('keeps identifier editing disabled in read-only forms', () => {
  renderFieldContent(false, true)
  fireEvent.click(screen.getByRole('button', { name: 'Identifier' }))
  expect(
    screen.getByRole('checkbox', {
      name: 'Gera breytingu á identifier (má vera textastrengur)',
    }),
  ).toHaveProperty('disabled', true)
  expect(screen.getByRole('textbox', { name: 'identifier' })).toHaveProperty(
    'readOnly',
    true,
  )
})

it('preserves the identifier accordion state across field changes independently of the preview', () => {
  const { selectField } = renderFieldContent()
  fireEvent.click(screen.getByRole('button', { name: 'Identifier' }))
  fireEvent.click(screen.getByRole('button', { name: 'Sýnishorn' }))

  selectField('second-field')
  expect(
    screen
      .getByRole('button', { name: 'Identifier' })
      .getAttribute('aria-expanded'),
  ).toBe('true')
  expect(
    screen
      .getByRole('button', { name: 'Sýnishorn' })
      .getAttribute('aria-expanded'),
  ).toBe('true')

  fireEvent.click(screen.getByRole('button', { name: 'Identifier' }))
  selectField('third-field')
  expect(
    screen
      .getByRole('button', { name: 'Identifier' })
      .getAttribute('aria-expanded'),
  ).toBe('false')
  expect(
    screen
      .getByRole('button', { name: 'Sýnishorn' })
      .getAttribute('aria-expanded'),
  ).toBe('true')
})

it.each([false, true])(
  'initializes the Zendesk accordion from zendeskIsCustomField=%s without changing the mapping',
  (zendeskIsCustomField) => {
    const { controlDispatch } = renderFieldContent(false, false, {
      zendeskIsCustomField,
      zendeskCustomFieldId: '123',
    })
    const toggle = screen.getByRole('button', { name: 'Zendesk' })
    expect(toggle.getAttribute('aria-expanded')).toBe(
      String(zendeskIsCustomField),
    )
    const content = document.getElementById(
      toggle.getAttribute('aria-controls') ?? '',
    )
    if (!content) throw new Error('Missing Zendesk accordion content')
    expect(
      within(content).getByRole('checkbox', { name: 'Zendesk reitur' }),
    ).toHaveProperty('checked', zendeskIsCustomField)
    if (zendeskIsCustomField) {
      expect(
        within(content).getByPlaceholderText('Zendesk field id'),
      ).toHaveProperty('value', '123')
    }
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe(
      String(!zendeskIsCustomField),
    )
    expect(controlDispatch).not.toHaveBeenCalled()
  },
)

it('allows Zendesk mapping on a pregenerated field without settings', () => {
  const { selectItem, controlDispatch, updateActiveItem } = renderMainContent(
    false,
    'zendesk',
  )
  selectItem({
    type: 'Field',
    data: {
      id: 'field',
      screenId: 'screen',
      fieldType: FieldTypesEnum.TEXTBOX,
      fieldSettings: null,
    },
  })
  const toggle = screen.getByRole('button', { name: 'Zendesk' })
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(toggle)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Zendesk reitur' }))
  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'SET_ZENDESK_FIELD_SETTINGS',
    payload: {
      property: 'zendeskIsCustomField',
      value: true,
      update: updateActiveItem,
    },
  })
})

it('keeps the Zendesk checkbox behavior of disabling the mapping and clearing its field ID', () => {
  const { controlDispatch, updateActiveItem } = renderFieldContent(
    false,
    false,
    {
      zendeskIsCustomField: true,
      zendeskCustomFieldId: '123',
    },
  )
  fireEvent.click(screen.getByRole('checkbox', { name: 'Zendesk reitur' }))
  expect(controlDispatch).toHaveBeenCalledTimes(2)
  expect(controlDispatch).toHaveBeenNthCalledWith(1, {
    type: 'SET_ZENDESK_FIELD_SETTINGS',
    payload: {
      property: 'zendeskIsCustomField',
      value: false,
      update: updateActiveItem,
    },
  })
  expect(controlDispatch).toHaveBeenNthCalledWith(2, {
    type: 'SET_ZENDESK_FIELD_SETTINGS',
    payload: {
      property: 'zendeskCustomFieldId',
      value: '',
      update: updateActiveItem,
    },
  })
})

it('keeps the Zendesk checkbox and field ID read-only while allowing the accordion to close', () => {
  const { controlDispatch } = renderFieldContent(false, true, {
    zendeskIsCustomField: true,
    zendeskCustomFieldId: '123',
  })
  expect(
    screen.getByRole('checkbox', { name: 'Zendesk reitur' }),
  ).toHaveProperty('disabled', true)
  expect(screen.getByPlaceholderText('Zendesk field id')).toHaveProperty(
    'readOnly',
    true,
  )
  const toggle = screen.getByRole('button', { name: 'Zendesk' })
  fireEvent.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(controlDispatch).not.toHaveBeenCalled()
})

it('uses the selected field population setting when initializing its accordion', () => {
  const { selectField } = renderFieldContent()
  fireEvent.click(screen.getByRole('button', { name: 'Populate' }))
  selectField('populated-field', true)
  const toggle = screen.getByRole('button', { name: 'Populate' })
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(toggle)
  selectField('unpopulated-field', false)
  expect(
    screen
      .getByRole('button', { name: 'Populate' })
      .getAttribute('aria-expanded'),
  ).toBe('false')
})

it.each([false, true])(
  'renders default-open accordions expanded before mount effects in a Zendesk=%s form',
  (isZendesk) => {
    const { initialMarkup } = renderFieldContent(
      true,
      false,
      isZendesk ? { zendeskIsCustomField: true } : undefined,
      { preview: true, identifier: true },
    )
    const container = document.createElement('div')
    container.innerHTML = initialMarkup()
    const labels = isZendesk
      ? ['Sýnishorn', 'Zendesk']
      : ['Populate', 'Sýnishorn', 'Identifier']
    for (const label of labels) {
      expect(
        within(container)
          .getByRole('button', { name: label })
          .getAttribute('aria-expanded'),
      ).toBe('true')
    }
  },
)

it.each([
  {
    fieldType: FieldTypesEnum.ASSETS,
    isDropdown: true,
    showsExplanation: true,
  },
  {
    fieldType: FieldTypesEnum.ASSETS,
    isDropdown: false,
    showsExplanation: false,
  },
  {
    fieldType: FieldTypesEnum.TEXTBOX,
    isDropdown: true,
    showsExplanation: false,
  },
])(
  'shows the population precedence explanation for $fieldType with isDropdown=$isDropdown: $showsExplanation',
  ({ fieldType, isDropdown, showsExplanation }) => {
    renderFieldContent(
      false,
      false,
      undefined,
      {},
      {
        fieldType,
        fieldSettings: { assetType: AssetTypes.REAL_ESTATE, isDropdown },
      },
    )
    const toggle = screen.getByRole('button', { name: 'Populate' })
    fireEvent.click(toggle)
    const content = document.getElementById(
      toggle.getAttribute('aria-controls') ?? '',
    )
    if (!content) throw new Error('Missing population accordion content')
    const checkboxLabel = within(content)
      .getByRole('checkbox', {
        name: /Sækja gögn þegar skjár opnast \(POPULATE\)/,
      })
      .closest('label')
    if (!checkboxLabel) throw new Error('Missing population checkbox label')
    expect(
      Boolean(
        within(checkboxLabel).queryByText(
          'Ef populate er valið þá kemur það í stað listans af eigin fasteignum og sá listi er ekki sóttur',
        ),
      ),
    ).toBe(showsExplanation)
  },
)

it('shows the configured-list replacement explanation as the dropdown population checkbox sublabel', () => {
  renderFieldContent(
    false,
    false,
    undefined,
    {},
    {
      fieldType: FieldTypesEnum.DROPDOWN_LIST,
    },
  )
  fireEvent.click(screen.getByRole('button', { name: 'Populate' }))
  const checkboxLabel = screen
    .getByRole('checkbox', {
      name: /Sækja gögn þegar skjár opnast \(POPULATE\)/,
    })
    .closest('label')
  if (!checkboxLabel) throw new Error('Missing population checkbox label')
  expect(
    within(checkboxLabel).getByText(
      'Ef populate er valið kemur það í stað listans',
    ),
  ).toBeTruthy()
})

it('enables vehicle population and explains that it replaces the own-vehicle list', () => {
  const { controlDispatch, updateActiveItem } = renderFieldContent(
    false,
    false,
    undefined,
    {},
    {
      fieldType: FieldTypesEnum.ASSETS,
      fieldSettings: { assetType: AssetTypes.VEHICLE, isDropdown: true },
    },
  )
  fireEvent.click(screen.getByRole('button', { name: 'Populate' }))
  expect(
    screen.getByText(
      'Ef populate er valið þá kemur það í stað listans af eigin ökutækjum og sá listi er ekki sóttur',
    ),
  ).toBeTruthy()
  fireEvent.click(
    screen.getByRole('checkbox', {
      name: /Sækja gögn þegar skjár opnast \(POPULATE\)/,
    }),
  )
  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'SET_ANY_FIELD_SETTING',
    payload: {
      property: 'shouldPopulate',
      value: true,
      update: updateActiveItem,
    },
  })
})

it.each([
  FieldTypesEnum.ISK_NUMBERBOX,
  FieldTypesEnum.EMAIL,
  FieldTypesEnum.PHONE_NUMBER,
  FieldTypesEnum.NUMBERBOX,
  FieldTypesEnum.RADIO_BUTTONS,
])('enables POPULATE and request connections for %s fields', (fieldType) => {
  renderFieldContent(
    true,
    false,
    undefined,
    {},
    {
      fieldType,
    },
  )
  expect(
    screen
      .getByRole('button', { name: 'Populate' })
      .getAttribute('aria-expanded'),
  ).toBe('true')
  expect(
    screen.getByRole('checkbox', {
      name: /^Sækja gögn þegar skjár opnast \(POPULATE\)/,
    }),
  ).toHaveProperty('checked', true)
  expect(
    screen.getByText('Velja reiti af fyrri skjám til að senda svör með beiðni'),
  ).toBeTruthy()
})

it.each([false, true])(
  'passes population eligibility to the inline preview for a multiset field on an isMulti=%s screen',
  (isMulti) => {
    renderFieldContent(
      true,
      false,
      undefined,
      {},
      { fieldType: FieldTypesEnum.TEXTBOX, isPartOfMultiset: true },
      isMulti,
    )
    expect(screen.getByRole('button', { name: 'Populate' })).toBeTruthy()
    expect(
      screen.getByRole('checkbox', { name: /^Sækja gögn þegar skjár opnast/ }),
    ).toHaveProperty('disabled', isMulti)
    fireEvent.click(screen.getByRole('button', { name: 'Sýnishorn' }))
    expect(
      screen
        .getByTestId('inline-preview')
        .getAttribute('data-population-enabled'),
    ).toBe(String(!isMulti))
  },
)

it.each([FieldTypesEnum.DROPDOWN_LIST, FieldTypesEnum.RADIO_BUTTONS])(
  'allows population for a repeated %s',
  (fieldType) => {
    renderFieldContent(
      true,
      false,
      undefined,
      {},
      { fieldType, isPartOfMultiset: true },
      true,
    )
    expect(
      screen.getByRole('checkbox', { name: /^Sækja gögn þegar skjár opnast/ }),
    ).toHaveProperty('disabled', false)
    fireEvent.click(screen.getByRole('button', { name: 'Sýnishorn' }))
    expect(
      screen
        .getByTestId('inline-preview')
        .getAttribute('data-population-enabled'),
    ).toBe('true')
  },
)

it.each([false, true])(
  'explains disabled multiset population above the checkbox without changing the saved flag (checked: %s)',
  (shouldPopulate) => {
    const { controlDispatch } = renderFieldContent(
      shouldPopulate,
      false,
      undefined,
      {},
      { fieldType: FieldTypesEnum.TEXTBOX, isPartOfMultiset: true },
      true,
    )
    const accordion = screen.getByRole('button', { name: 'Populate' })
    if (!shouldPopulate) fireEvent.click(accordion)
    const explanation = screen.getByText(
      'Ekki er hægt að nota Populate fyrir reiti í fjölmengi. Afveldu Hluti af fjölmengi til að virkja þennan valkost.',
    )
    const checkbox = screen.getByRole('checkbox', {
      name: /^Sækja gögn þegar skjár opnast/,
    })
    expect(checkbox).toHaveProperty('disabled', true)
    expect(checkbox).toHaveProperty('checked', shouldPopulate)
    expect(screen.getByText('Population examples')).toBeTruthy()
    expect(
      explanation.compareDocumentPosition(checkbox) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    fireEvent.click(checkbox)
    expect(controlDispatch).not.toHaveBeenCalled()
    expect(
      screen.queryByText(
        'Velja reiti af fyrri skjám til að senda svör með beiðni',
      ),
    ).toBeNull()
  },
)
