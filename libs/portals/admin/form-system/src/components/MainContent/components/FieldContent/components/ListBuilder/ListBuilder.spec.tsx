import { render, screen } from '@testing-library/react'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { ReactNode, useContext } from 'react'
import { IntlProvider } from 'react-intl'
import { ControlContext } from '../../../../../../context/ControlContext'
import { ListBuilder } from './ListBuilder'

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useMutation: () => [jest.fn(), { loading: false }],
}))

jest.mock('./components/ListItem', () => ({ ListItem: () => null }))

jest.mock('@island.is/form-system/ui', () => ({
  m: Object.fromEntries(
    [
      'listBuilder',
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
  'shows template lists only for editable non-checkbox fields (%s, read-only: %s)',
  (fieldType, isReadOnly, visible) => {
    const Editor = () => {
      const context = useContext(ControlContext)
      return (
        <ControlContext.Provider
          value={{
            ...context,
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
  },
)
