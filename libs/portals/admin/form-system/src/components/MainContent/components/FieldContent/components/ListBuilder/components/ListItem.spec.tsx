import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps, ReactNode, useContext } from 'react'
import { IntlProvider } from 'react-intl'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { ControlContext } from '../../../../../../../context/ControlContext'
import { NavbarSelectStatus } from '../../../../../../../lib/utils/interfaces'
import { ListItem } from './ListItem'
import {
  Box,
  Icon,
  Input,
  ToggleSwitchCheckbox,
} from '@island.is/island-ui/core'

jest.mock('./ListItem.css', () => ({ dragHandle: 'drag-handle' }))

jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children, onClick }: ComponentProps<typeof Box>) => (
    <div onClick={onClick}>{children}</div>
  ),
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  GridColumn: ({ children }: { children: ReactNode }) => <>{children}</>,
  GridRow: ({ children }: { children: ReactNode }) => <>{children}</>,
  Icon: ({ icon }: ComponentProps<typeof Icon>) => <span aria-label={icon} />,
  Input: ({ label, value }: ComponentProps<typeof Input>) => (
    <input aria-label={label} value={value} readOnly />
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

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useMutation: () => [jest.fn()],
}))

jest.mock('@dnd-kit/sortable', () => ({
  useSortable: () => ({ attributes: {}, listeners: {}, isDragging: false }),
}))

jest.mock('@island.is/form-system/ui', () => ({
  m: Object.fromEntries(
    [
      'connect',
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
) => {
  const controlDispatch = jest.fn()
  const setSelectStatus = jest.fn()
  const setConnecting = jest.fn()
  const option = { id: 'second', label: { is: 'Second' } }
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
                list: [{ id: 'first' }, option],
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
    const { controlDispatch, setSelectStatus, setConnecting, option } =
      renderOption(connecting)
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
