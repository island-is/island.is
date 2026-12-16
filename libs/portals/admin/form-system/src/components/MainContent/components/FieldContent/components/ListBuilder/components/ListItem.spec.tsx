import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps, ReactNode, useContext } from 'react'
import { IntlProvider } from 'react-intl'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { ControlContext } from '../../../../../../../context/ControlContext'
import { NavbarSelectStatus } from '../../../../../../../lib/utils/interfaces'
import { ListItem } from './ListItem'
import { FormSystemField, FormSystemListItem } from '@island.is/api/schema'
import {
  ItemSaveQueue,
  queueItemSaveFn,
} from '../../../../../../../lib/utils/updateActiveItem'
import {
  Box,
  Checkbox,
  Icon,
  Input,
  toast,
  ToggleSwitchCheckbox,
} from '@island.is/island-ui/core'

jest.mock('./ListItem.css', () => ({ dragHandle: 'drag-handle' }))

jest.mock('@island.is/island-ui/core', () => ({
  toast: { error: jest.fn() },
  Box: ({ children, onClick }: ComponentProps<typeof Box>) => (
    <div onClick={onClick}>{children}</div>
  ),
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  GridColumn: ({ children }: { children: ReactNode }) => <>{children}</>,
  GridRow: ({ children }: { children: ReactNode }) => <>{children}</>,
  Icon: ({ icon }: ComponentProps<typeof Icon>) => <span aria-label={icon} />,
  Input: ({
    label,
    id,
    name,
    value,
    onFocus,
    onBlur,
    onChange,
    readOnly,
  }: ComponentProps<typeof Input>) => (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        value={value}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={onChange}
        readOnly={readOnly}
      />
    </>
  ),
  Checkbox: ({
    label,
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
    </label>
  ),
  ToggleSwitchCheckbox: ({
    label,
    checked,
    disabled,
    onChange,
  }: ComponentProps<typeof ToggleSwitchCheckbox>) => (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange?.(event.target.checked)}
    />
  ),
}))

const mockUpdateListItem = jest.fn()

beforeEach(() => {
  mockUpdateListItem.mockReset().mockResolvedValue({})
})

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useMutation: () => [mockUpdateListItem],
}))

jest.mock('@dnd-kit/sortable', () => ({
  useSortable: () => ({ attributes: {}, listeners: {}, isDragging: false }),
}))

jest.mock('@island.is/form-system/ui', () => ({
  m: Object.fromEntries(
    [
      'connect',
      'required',
      'saveListItemError',
      'selected',
      'hasConnections',
      'name',
      'nameEnglish',
      'tooltip',
      'tooltipEnglish',
      'subLabel',
      'subLabelEnglish',
    ].map((key) => [key, { id: key, defaultMessage: key }]),
  ),
}))

const renderOption = (
  connecting: boolean,
  isReadOnly = false,
  fieldType = FieldTypesEnum.CHECKBOX,
  renderBoth = false,
) => {
  const controlDispatch = jest.fn()
  const setSelectStatus = jest.fn()
  const setConnecting = jest.fn()
  const option = { id: 'second', label: { is: 'Second' } }
  const first = { id: 'first', label: { is: 'First' } }
  const Editor = () => {
    const context = useContext(ControlContext)
    return (
      <ControlContext.Provider
        value={{
          ...context,
          controlDispatch,
          setSelectStatus,
          control: {
            ...context.control,
            isReadOnly,
            activeItem: {
              type: 'Field',
              data: {
                id: 'group',
                fieldType,
                name: {},
                screenId: 'screen',
                isRequired: false,
                isPartOfMultiset: false,
                fieldSettings: {
                  isCheckboxGroup: fieldType === FieldTypesEnum.CHECKBOX,
                },
                list: [first, option],
              },
            },
            form: { dependencies: [] },
          },
        }}
      >
        <ListItem
          listItem={option}
          connecting={connecting}
          index={1}
          setConnecting={setConnecting}
          toggleSelected={jest.fn()}
        />
        {renderBoth && (
          <ListItem
            listItem={first}
            connecting={false}
            index={0}
            setConnecting={setConnecting}
            toggleSelected={jest.fn()}
          />
        )}
      </ControlContext.Provider>
    )
  }
  render(
    <IntlProvider locale="en">
      <Editor />
    </IntlProvider>,
  )
  return { controlDispatch, setSelectStatus, setConnecting, option }
}

it('gives every option, property and language input its own matching label', () => {
  renderOption(false, false, FieldTypesEnum.CHECKBOX, true)
  const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
  expect(inputs).toHaveLength(14)
  expect(new Set(inputs.map((input) => input.id)).size).toBe(14)
  for (const input of inputs) {
    expect(input.id).not.toBe('')
    expect(input.labels).toHaveLength(1)
    expect(input.labels?.[0].htmlFor).toBe(input.id)
  }
})

const renderTranslation = (
  isReadOnly = false,
  saveQueue: ItemSaveQueue = {
    pending: new Map(),
    submissionServiceUrl: undefined,
  },
) => {
  const option: FormSystemListItem = {
    id: 'option',
    label: { is: 'Heiti', en: '' },
    tooltip: { is: 'Hjálp', en: '' },
    subLabel: { is: 'Undirtexti', en: '' },
  }
  let field: FormSystemField = {
    id: 'group',
    name: {},
    screenId: 'screen',
    isRequired: false,
    isPartOfMultiset: false,
    fieldType: FieldTypesEnum.CHECKBOX,
    fieldSettings: { isCheckboxGroup: true },
    list: [option],
  }
  let resolveTranslation: (value: { translation: string }) => void = () => {
    throw new Error('Translation request has not started')
  }
  const getTranslation = jest.fn(
    () =>
      new Promise<{ translation: string }>((resolve) => {
        resolveTranslation = resolve
      }),
  )
  const controlDispatch = jest.fn()
  let fields: FormSystemField[] = [field]
  const Editor = () => {
    const context = useContext(ControlContext)
    return (
      <ControlContext.Provider
        value={{
          ...context,
          controlDispatch,
          getTranslation,
          queueItemSave: (id, save) => queueItemSaveFn(id, save, saveQueue),
          setFocus: jest.fn(),
          control: {
            ...context.control,
            isReadOnly,
            activeItem: { type: 'Field', data: field },
            form: { ...context.control.form, fields, dependencies: [] },
          },
        }}
      >
        <ListItem
          listItem={
            field.list?.find((item) => item?.id === option.id) ?? option
          }
          connecting={false}
          index={0}
          setConnecting={jest.fn()}
          toggleSelected={jest.fn()}
        />
      </ControlContext.Provider>
    )
  }
  const result = render(
    <IntlProvider locale="en">
      <Editor />
    </IntlProvider>,
  )
  return {
    controlDispatch,
    getTranslation,
    option,
    complete: async () => {
      await act(async () => resolveTranslation({ translation: 'Translated' }))
    },
    change: (
      nextField: FormSystemField,
      nextFields = [nextField],
      nextReadOnly = isReadOnly,
    ) => {
      field = nextField
      fields = nextFields
      isReadOnly = nextReadOnly
      result.rerender(
        <IntlProvider locale="en">
          <Editor />
        </IntlProvider>,
      )
    },
    field,
    unmount: result.unmount,
  }
}

it.each([false, true])(
  'saves the changed requirement for only the edited option (initial: %s)',
  async (isRequired) => {
    const { field, option, change, controlDispatch } = renderTranslation()
    change({ ...field, list: [{ ...option, isRequired }] })
    const checkbox = screen.getByRole('checkbox', { name: 'required' })
    expect(checkbox).toHaveProperty('checked', isRequired)
    await userEvent.setup().click(checkbox)
    expect(controlDispatch).toHaveBeenCalledWith({
      type: 'CHANGE_LIST_ITEM',
      payload: {
        id: option.id,
        fieldId: field.id,
        property: 'isRequired',
        value: !isRequired,
      },
    })
    expect(mockUpdateListItem).toHaveBeenCalledWith({
      variables: {
        input: {
          id: option.id,
          updateListItemDto: { isRequired: !isRequired },
        },
      },
    })
  },
)

it('restores the saved requirement and reports a failed save', async () => {
  const { controlDispatch } = renderTranslation()
  let rejectSave: (error: Error) => void
  mockUpdateListItem.mockReturnValueOnce(
    new Promise((_, reject) => {
      rejectSave = reject
    }),
  )
  const checkbox = screen.getByRole('checkbox', { name: 'required' })
  await userEvent.setup().click(checkbox)
  expect(checkbox).toHaveProperty('checked', true)
  expect(checkbox).toHaveProperty('disabled', true)
  await act(async () => rejectSave(new Error('Save failed')))
  expect(toast.error).toHaveBeenCalledWith('saveListItemError')
  expect(checkbox).toHaveProperty('checked', false)
  expect(checkbox).toHaveProperty('disabled', false)
  expect(controlDispatch).not.toHaveBeenCalled()
})

it.each([FieldTypesEnum.CHECKBOX, FieldTypesEnum.RADIO_BUTTONS])(
  'shows both sublabels before the tooltips for %s',
  (fieldType) => {
    renderOption(false, false, fieldType)
    expect(screen.getAllByLabelText(/^(subLabel|tooltip)/)).toEqual([
      screen.getByLabelText('subLabel'),
      screen.getByLabelText('subLabelEnglish'),
      screen.getByLabelText('tooltip'),
      screen.getByLabelText('tooltipEnglish'),
    ])
  },
)

it.each(['label', 'tooltip', 'subLabel'] as const)(
  'applies and saves the %s translation to the original option after blur',
  async (property) => {
    const editor = renderTranslation()
    fireEvent.focus(
      screen.getByLabelText(
        property === 'label' ? 'nameEnglish' : `${property}English`,
      ),
    )
    expect(editor.getTranslation).toHaveBeenCalledWith(
      editor.option[property]?.is,
    )
    fireEvent.blur(
      screen.getByLabelText(
        property === 'label' ? 'nameEnglish' : `${property}English`,
      ),
    )
    expect(mockUpdateListItem).not.toHaveBeenCalled()
    await editor.complete()
    expect(editor.controlDispatch).toHaveBeenCalledWith({
      type: 'CHANGE_LIST_ITEM',
      payload: {
        property,
        lang: 'en',
        value: 'Translated',
        id: 'option',
        fieldId: 'group',
      },
    })
    expect(mockUpdateListItem).toHaveBeenCalledWith({
      variables: {
        input: {
          id: 'option',
          updateListItemDto: {
            [property]: { ...editor.option[property], en: 'Translated' },
          },
        },
      },
    })
  },
)

it.each(['label', 'tooltip', 'subLabel'] as const)(
  'preserves manual English %s edits made while translation is pending',
  async (property) => {
    const editor = renderTranslation()
    const input = screen.getByLabelText(
      property === 'label' ? 'nameEnglish' : `${property}English`,
    )
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Manual edit' } })
    editor.change({
      ...editor.field,
      list: [
        {
          ...editor.option,
          [property]: { is: editor.option[property]?.is, en: 'Manual edit' },
        },
      ],
    })
    editor.controlDispatch.mockClear()
    await editor.complete()
    expect(editor.controlDispatch).not.toHaveBeenCalled()
    expect(mockUpdateListItem).not.toHaveBeenCalled()
  },
)

it.each(['label', 'tooltip', 'subLabel'] as const)(
  'does not overwrite a manually cleared English %s',
  async (property) => {
    const editor = renderTranslation()
    const label = property === 'label' ? 'nameEnglish' : `${property}English`
    fireEvent.focus(screen.getByLabelText(label))
    fireEvent.change(screen.getByLabelText(label), {
      target: { value: 'Manual edit' },
    })
    editor.change({
      ...editor.field,
      list: [
        {
          ...editor.option,
          [property]: { ...editor.option[property], en: 'Manual edit' },
        },
      ],
    })
    fireEvent.change(screen.getByLabelText(label), { target: { value: '' } })
    editor.change(editor.field)
    editor.controlDispatch.mockClear()
    await editor.complete()
    expect(editor.controlDispatch).not.toHaveBeenCalled()
    expect(mockUpdateListItem).not.toHaveBeenCalled()
  },
)

it.each(['label', 'tooltip', 'subLabel'] as const)(
  'discards the %s translation when its Icelandic source changes',
  async (property) => {
    const editor = renderTranslation()
    fireEvent.focus(
      screen.getByLabelText(
        property === 'label' ? 'nameEnglish' : `${property}English`,
      ),
    )
    editor.change({
      ...editor.field,
      list: [
        {
          ...editor.option,
          [property]: { ...editor.option[property], is: 'Updated source' },
        },
      ],
    })
    await editor.complete()
    expect(editor.controlDispatch).not.toHaveBeenCalled()
    expect(mockUpdateListItem).not.toHaveBeenCalled()
  },
)

it('does not translate options in read-only mode', () => {
  const editor = renderTranslation(true)
  fireEvent.focus(screen.getByLabelText('subLabelEnglish'))
  expect(editor.getTranslation).not.toHaveBeenCalled()
})

it('discards a translation when the option becomes read-only', async () => {
  const editor = renderTranslation()
  fireEvent.focus(screen.getByLabelText('subLabelEnglish'))
  editor.change(editor.field, [editor.field], true)
  await editor.complete()
  expect(editor.controlDispatch).not.toHaveBeenCalled()
  expect(mockUpdateListItem).not.toHaveBeenCalled()
})

it('saves an accepted translation after an earlier option save completes', async () => {
  const editor = renderTranslation()
  let completeSave: () => void = () => {
    throw new Error('Save has not started')
  }
  mockUpdateListItem.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        completeSave = resolve
      }),
  )
  fireEvent.blur(screen.getByLabelText('subLabel'))
  expect(mockUpdateListItem).toHaveBeenCalledTimes(1)
  expect(
    mockUpdateListItem.mock.calls[0][0].variables.input.updateListItemDto,
  ).not.toHaveProperty('isSelected')
  fireEvent.focus(screen.getByLabelText('subLabelEnglish'))
  await editor.complete()
  expect(mockUpdateListItem).toHaveBeenCalledTimes(1)
  await act(async () => completeSave())
  expect(mockUpdateListItem).toHaveBeenCalledTimes(2)
  expect(mockUpdateListItem).toHaveBeenLastCalledWith({
    variables: {
      input: {
        id: 'option',
        updateListItemDto: {
          subLabel: { ...editor.option.subLabel, en: 'Translated' },
        },
      },
    },
  })
})

it('keeps accepted translations ahead of newer manual saves after reopening the editor', async () => {
  const saveQueue: ItemSaveQueue = {
    pending: new Map(),
    submissionServiceUrl: undefined,
  }
  let savedEnglish = ''
  let completeSave: () => void = () => {
    throw new Error('Save has not started')
  }
  mockUpdateListItem.mockImplementation(async (request) => {
    savedEnglish = request.variables.input.updateListItemDto.subLabel.en
    return {}
  })
  mockUpdateListItem.mockImplementationOnce(
    (request) =>
      new Promise<void>((resolve) => {
        completeSave = () => {
          savedEnglish = request.variables.input.updateListItemDto.subLabel.en
          resolve()
        }
      }),
  )
  const original = renderTranslation(false, saveQueue)
  fireEvent.focus(screen.getByLabelText('subLabelEnglish'))
  await original.complete()
  expect(mockUpdateListItem).toHaveBeenCalledTimes(1)
  original.unmount()

  const reopened = renderTranslation(false, saveQueue)
  const manualOption = {
    ...reopened.option,
    subLabel: { is: reopened.option.subLabel?.is, en: 'Manual edit' },
  }
  fireEvent.change(screen.getByLabelText('subLabelEnglish'), {
    target: { value: 'Manual edit' },
  })
  reopened.change({ ...reopened.field, list: [manualOption] })
  fireEvent.blur(screen.getByLabelText('subLabelEnglish'))
  expect(mockUpdateListItem).toHaveBeenCalledTimes(1)

  await act(async () => completeSave())
  expect(mockUpdateListItem).toHaveBeenCalledTimes(2)
  expect(savedEnglish).toBe('Manual edit')
  expect(saveQueue.pending.size).toBe(0)
})

it.each(['option removed', 'field removed', 'different field', 'unmounted'])(
  'ignores a pending sublabel translation after %s',
  async (change) => {
    const editor = renderTranslation()
    fireEvent.focus(screen.getByLabelText('subLabelEnglish'))
    if (change === 'option removed')
      editor.change({ ...editor.field, list: [] })
    if (change === 'field removed') editor.change(editor.field, [])
    if (change === 'different field')
      editor.change({ ...editor.field, id: 'different' })
    if (change === 'unmounted') editor.unmount()
    await editor.complete()
    expect(editor.controlDispatch).not.toHaveBeenCalled()
  },
)

it.each([
  [FieldTypesEnum.CHECKBOX, false],
  [FieldTypesEnum.RADIO_BUTTONS, true],
  [FieldTypesEnum.DROPDOWN_LIST, true],
])(
  'shows default selection only for non-checkbox options (%s)',
  (fieldType, visible) => {
    const { controlDispatch } = renderOption(false, false, fieldType)
    const selected = screen.queryByRole('checkbox', { name: 'selected' })
    expect(selected !== null).toBe(visible)
    expect(screen.queryByRole('checkbox', { name: 'required' }) !== null).toBe(
      !visible,
    )
    if (selected) {
      fireEvent.click(selected)
      expect(controlDispatch).toHaveBeenCalledWith({
        type: 'SET_LIST_ITEM_SELECTED',
        payload: { id: 'second' },
      })
    }
  },
)

it.each([false, true])(
  'toggles a checkbox option connection from checked=%s',
  (connecting) => {
    const {
      controlDispatch,
      setSelectStatus,
      setConnecting,
      option,
    } = renderOption(connecting)
    const toggle = screen.getByRole('checkbox', { name: 'connect' })
    expect(toggle).toHaveProperty('checked', connecting)
    fireEvent.click(toggle)
    expect(setSelectStatus).toHaveBeenCalledWith(
      connecting
        ? NavbarSelectStatus.ON_WITHOUT_SELECT
        : NavbarSelectStatus.LIST_ITEM,
    )
    expect(setConnecting.mock.calls[0][0]([true, connecting, true])).toEqual([
      false,
      !connecting,
      false,
    ])
    expect(controlDispatch).toHaveBeenCalledWith({
      type: 'SET_ACTIVE_LIST_ITEM',
      payload: { listItem: connecting ? null : option },
    })
  },
)

it('disables the option connection switch in read-only mode', async () => {
  const { controlDispatch, setSelectStatus } = renderOption(false, true)
  const toggle = screen.getByRole('checkbox', { name: 'connect' })
  expect(screen.getByRole('checkbox', { name: 'required' })).toHaveProperty(
    'disabled',
    true,
  )
  expect(toggle).toHaveProperty('disabled', true)
  await userEvent.click(toggle)
  expect(controlDispatch).not.toHaveBeenCalled()
  expect(setSelectStatus).not.toHaveBeenCalled()
})

it('cleans up connections and selection when deleting the connected option', async () => {
  const { controlDispatch, setSelectStatus, setConnecting } = renderOption(true)
  await userEvent.click(screen.getByLabelText('trash'))
  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'REMOVE_LIST_ITEM',
    payload: { id: 'second' },
  })
  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'REMOVE_DEPENDENCIES',
    payload: { activeId: 'second', update: expect.any(Function) },
  })
  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'SET_ACTIVE_LIST_ITEM',
    payload: { listItem: null },
  })
  expect(setConnecting.mock.calls[0][0]([false, true, false])).toEqual([
    false,
    false,
  ])
  expect(setSelectStatus).toHaveBeenCalledWith(
    NavbarSelectStatus.ON_WITHOUT_SELECT,
  )
})
