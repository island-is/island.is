import { act, fireEvent, render, screen } from '@testing-library/react'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { ReactNode, useContext } from 'react'
import { IntlProvider } from 'react-intl'
import { ControlContext } from '../../../../../../context/ControlContext'
import { ListBuilder } from './ListBuilder'
import { NavbarSelectStatus } from '../../../../../../lib/utils/interfaces'
import {
  ItemSaveQueue,
  queueItemSaveFn,
} from '../../../../../../lib/utils/updateActiveItem'
import type { ComponentProps } from 'react'
import type { ListItem } from './components/ListItem'
import type { FormSystemListItem } from '@island.is/api/schema'

const mockUpdateListItem = jest.fn()

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useMutation: () => [mockUpdateListItem, { loading: false }],
}))

jest.mock('./components/ListItem', () => ({
  ListItem: ({
    listItem,
    connecting,
    index,
    setConnecting,
    toggleSelected,
  }: ComponentProps<typeof ListItem>) => (
    <>
      <button
        onClick={() =>
          setConnecting((previous) => previous.map((_, i) => i === index))
        }
      >
        {listItem.id}: {connecting ? 'on' : 'off'}
      </button>
      <button
        onClick={() => toggleSelected(listItem.id ?? '', !listItem.isSelected)}
      >
        Select {listItem.id}
      </button>
    </>
  ),
}))

jest.mock('@island.is/form-system/ui', () => ({
  m: Object.fromEntries(
    [
      'listBuilder',
      'checkboxNameLinkHelp',
      'checkboxNameLinkExample',
      'predeterminedLists',
      'chooseListType',
      'areYouSure',
      'noListSelected',
      'noListSelectedDescription',
      'addListItem',
      'finish',
    ].map((key) => [key, { id: key, defaultMessage: key }]),
  ),
}))

jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Stack: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Button: ({ children }: { children: ReactNode }) => (
    <button>{children}</button>
  ),
  Icon: () => null,
  Divider: () => null,
  ModalBase: () => null,
  Select: ({ label }: { label: string }) => <select aria-label={label} />,
}))

it.each([
  [FieldTypesEnum.CHECKBOX, false, false],
  [FieldTypesEnum.RADIO_BUTTONS, false, true],
  [FieldTypesEnum.DROPDOWN_LIST, false, true],
  [FieldTypesEnum.DROPDOWN_LIST, true, false],
])(
  'shows field-specific list builder controls and help (%s, read-only: %s)',
  (fieldType, isReadOnly, visible) => {
    const Editor = () => {
      const context = useContext(ControlContext)
      return (
        <ControlContext.Provider
          value={{
            ...context,
            controlDispatch: jest.fn(),
            setSelectStatus: jest.fn(),
            control: {
              ...context.control,
              isReadOnly,
              activeItem: {
                type: 'Field',
                data: {
                  id: 'field',
                  fieldType,
                  name: {},
                  screenId: 'screen',
                  isRequired: false,
                  isPartOfMultiset: false,
                  fieldSettings: {
                    isCheckboxGroup: fieldType === FieldTypesEnum.CHECKBOX,
                  },
                  list: [],
                },
              },
            },
          }}
        >
          <ListBuilder />
        </ControlContext.Provider>
      )
    }
    render(
      <IntlProvider locale="is" defaultLocale="is">
        <Editor />
      </IntlProvider>,
    )
    expect(screen.queryByRole('combobox') !== null).toBe(visible)
    const help = screen.queryByText(/^checkboxNameLinkHelp/)
    if (fieldType === FieldTypesEnum.CHECKBOX) {
      expect(help?.querySelector('br')?.nextSibling?.textContent).toBe(
        'checkboxNameLinkExample',
      )
    } else {
      expect(help).toBeNull()
    }
  },
)

it('clears the connection session when deleting an unconnected option resets the switches', () => {
  const controlDispatch = jest.fn()
  const setSelectStatus = jest.fn()
  let list: FormSystemListItem[] = [{ id: 'first' }, { id: 'second' }]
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
            activeListItem: { id: 'first' },
            activeItem: {
              type: 'Field',
              data: {
                id: 'field',
                fieldType: FieldTypesEnum.CHECKBOX,
                name: {},
                screenId: 'screen',
                isRequired: false,
                isPartOfMultiset: false,
                fieldSettings: { isCheckboxGroup: true },
                list,
              },
            },
          },
        }}
      >
        <ListBuilder />
      </ControlContext.Provider>
    )
  }
  const content = () => (
    <IntlProvider locale="is">
      <Editor />
    </IntlProvider>
  )
  const rendered = render(content())
  fireEvent.click(screen.getByRole('button', { name: 'first: off' }))
  expect(screen.getByRole('button', { name: 'first: on' })).toBeTruthy()
  controlDispatch.mockClear()
  setSelectStatus.mockClear()
  list = [list[0]]
  rendered.rerender(content())
  expect(screen.getByRole('button', { name: 'first: off' })).toBeTruthy()
  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'SET_ACTIVE_LIST_ITEM',
    payload: { listItem: null },
  })
  expect(setSelectStatus).toHaveBeenCalledWith(
    NavbarSelectStatus.ON_WITHOUT_SELECT,
  )
})

it('queues both selection updates behind content saves for their own options', async () => {
  mockUpdateListItem.mockClear().mockResolvedValue({})
  const saveQueue: ItemSaveQueue = {
    pending: new Map(),
    submissionServiceUrl: undefined,
  }
  const queueItemSave = (id: string, save: () => Promise<void>) =>
    queueItemSaveFn(id, save, saveQueue)
  const startContentSave = (id: string) => {
    let complete = () => {
      throw new Error('Content save has not started')
    }
    queueItemSave(
      id,
      () =>
        new Promise<void>((resolve) => {
          complete = resolve
        }),
    )
    return () => complete()
  }
  const completeFirst = startContentSave('first')
  const completeSecond = startContentSave('second')
  const Editor = () => {
    const context = useContext(ControlContext)
    return (
      <ControlContext.Provider
        value={{
          ...context,
          controlDispatch: jest.fn(),
          setSelectStatus: jest.fn(),
          queueItemSave,
          control: {
            ...context.control,
            activeItem: {
              type: 'Field',
              data: {
                id: 'field',
                fieldType: FieldTypesEnum.RADIO_BUTTONS,
                name: {},
                screenId: 'screen',
                isRequired: false,
                isPartOfMultiset: false,
                list: [{ id: 'first', isSelected: true }, { id: 'second' }],
              },
            },
          },
        }}
      >
        <ListBuilder />
      </ControlContext.Provider>
    )
  }
  render(
    <IntlProvider locale="is" defaultLocale="is">
      <Editor />
    </IntlProvider>,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Select second' }))
  expect(mockUpdateListItem).not.toHaveBeenCalled()

  await act(async () => completeSecond())
  expect(mockUpdateListItem).toHaveBeenCalledTimes(1)
  expect(mockUpdateListItem).toHaveBeenLastCalledWith({
    variables: {
      input: { id: 'second', updateListItemDto: { isSelected: true } },
    },
  })

  await act(async () => completeFirst())
  expect(mockUpdateListItem).toHaveBeenCalledTimes(2)
  expect(mockUpdateListItem).toHaveBeenLastCalledWith({
    variables: {
      input: { id: 'first', updateListItemDto: { isSelected: false } },
    },
  })
})
