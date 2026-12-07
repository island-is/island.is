import { FormSystemField, FormSystemScreen } from '@island.is/api/schema'
import {
  ApplicantTypesEnum,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/enums'
import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react'
import { ReactNode, StrictMode, useContext, useReducer, useState } from 'react'
import { IntlProvider } from 'react-intl'
import { ControlContext, IControlContext } from '../../context/ControlContext'
import { controlReducer } from '../../hooks/controlReducer'
import { partiesStep } from '../../lib/utils/customSections'
import { NavbarSelectStatus } from '../../lib/utils/interfaces'
import { NavComponent } from './NavComponent'
import { NavbarSelect } from '../NavbarSelect/NavbarSelect'
import { IskSettings } from '../MainContent/components/FieldContent/components/FieldSettings/components/IskSettings'
import { ToggleConnection } from '../MainContent/components/FieldContent/components/FieldSettings/components/ToggleConnection'

jest.mock('@island.is/form-system/ui', () => ({
  m: {
    connect: { id: 'form.system:connect', defaultMessage: 'Tengja' },
    connectRequestInputs: {
      id: 'form.system:connect-request-inputs',
      defaultMessage: 'Velja reiti af fyrri skjám til að senda svör með beiðni',
    },
  },
}))

jest.mock('../MainContent/MainContent.css', () => ({
  identifierToggle: 'toggle',
}))
jest.mock('./NavComponent.css', () => ({
  navComponent: {},
  navBackgroundActive: {},
  navBackgroundDefault: {},
}))
jest.mock('./components/NavButtons', () => ({ NavButtons: () => null }))
jest.mock('@dnd-kit/sortable', () => ({
  useSortable: () => ({ attributes: {}, listeners: {}, isDragging: false }),
}))
jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children, title }: { children: ReactNode; title?: string }) => (
    <div title={title}>{children}</div>
  ),
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Checkbox: ({
    label,
    ariaLabel,
    checked,
    disabled,
    onChange,
  }: {
    label?: string
    ariaLabel?: string
    checked: boolean
    disabled?: boolean
    onChange?: () => void
  }) => (
    <input
      type="checkbox"
      aria-label={ariaLabel ?? label}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
    />
  ),
  ToggleSwitchCheckbox: ({
    label,
    checked,
    disabled,
    onChange,
  }: {
    label: string
    checked: boolean
    disabled?: boolean
    onChange: (checked: boolean) => void
  }) => (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
    />
  ),
  GridColumn: ({ children }: { children: ReactNode }) => <>{children}</>,
  GridRow: ({ children }: { children: ReactNode }) => <>{children}</>,
  Button: ({ children }: { children: ReactNode }) => (
    <button>{children}</button>
  ),
  Icon: () => null,
}))

const createField = (field: Partial<FormSystemField>): FormSystemField => ({
  id: 'field',
  fieldType: FieldTypesEnum.TEXTBOX,
  name: { is: '' },
  screenId: 'screen',
  isRequired: false,
  isPartOfMultiset: false,
  ...field,
})

it('disables the request-connection switch in read-only mode', () => {
  const setSelectStatus = jest.fn()
  const Form = () => {
    const context = useContext(ControlContext)
    return (
      <ControlContext.Provider
        value={{
          ...context,
          control: {
            ...context.control,
            isReadOnly: true,
            activeItem: { type: 'Field', data: createField({}) },
          },
          setSelectStatus,
        }}
      >
        <ToggleConnection status={NavbarSelectStatus.REQUEST_FIELDS} />
      </ControlContext.Provider>
    )
  }
  render(
    <IntlProvider locale="is" defaultLocale="is">
      <Form />
    </IntlProvider>,
  )
  const toggle = screen.getByRole('checkbox', {
    name: 'Velja reiti af fyrri skjám til að senda svör með beiðni',
  }) as HTMLInputElement
  expect(toggle.disabled).toBe(true)
  toggle.click()
  expect(setSelectStatus).not.toHaveBeenCalled()
})

it.each(['Field', 'Screen'] as const)(
  'connects only earlier-screen fields to the active %s and saves selections independently of dependencies',
  (type) => {
    const updateActiveItem = jest.fn()
    const currentScreen: FormSystemScreen = {
      id: 'current',
      sectionId: 'section',
      displayOrder: 1,
      shouldValidate: true,
      inputFieldIds: ['previous-field'],
    }
    const currentField = createField({
      id: 'current-field',
      screenId: 'current',
      name: { is: 'Current field' },
      fieldSettings: {
        shouldPopulate: true,
        inputFieldIds: ['previous-field'],
      },
    })
    const fields = [
      currentField,
      createField({
        id: 'previous-field',
        screenId: 'previous',
        name: { is: 'Previous answer' },
      }),
      createField({
        id: 'later-field',
        screenId: 'later',
        name: { is: 'Later answer' },
      }),
      createField({
        id: 'earlier-field',
        screenId: 'earlier',
        name: { is: 'Earlier section answer' },
      }),
      createField({
        id: 'same-screen-field',
        screenId: 'current',
        name: { is: 'Same screen answer' },
      }),
    ]
    const Form = () => {
      const context = useContext(ControlContext)
      const [control, controlDispatch] = useReducer(controlReducer, {
        ...context.control,
        activeItem:
          type === 'Field'
            ? { type, data: currentField }
            : { type, data: currentScreen },
        form: {
          ...context.control.form,
          fields,
          screens: [
            { id: 'later', sectionId: 'section', displayOrder: 2 },
            currentScreen,
            { id: 'previous', sectionId: 'section', displayOrder: 0 },
            { id: 'earlier', sectionId: 'earlier-section', displayOrder: 9 },
          ],
          sections: [
            { id: 'section', sectionType: SectionTypes.INPUT, displayOrder: 1 },
            {
              id: 'earlier-section',
              sectionType: SectionTypes.INPUT,
              displayOrder: 0,
            },
          ],
          dependencies: [],
        },
      })
      const [selectStatus, setSelectStatus] = useState(NavbarSelectStatus.OFF)
      const [openComponents, setOpenComponents] = useState({
        sections: ['section', 'earlier-section'],
        screens: ['current', 'previous', 'later', 'earlier'],
      })
      return (
        <ControlContext.Provider
          value={{
            ...context,
            control,
            controlDispatch,
            updateActiveItem,
            selectStatus,
            setSelectStatus,
            openComponents,
            setOpenComponents,
          }}
        >
          <ToggleConnection status={NavbarSelectStatus.REQUEST_FIELDS} />
          {selectStatus === NavbarSelectStatus.OFF ? (
            fields.map((field) => (
              <NavComponent
                key={field.id}
                type="Field"
                data={field}
                active={field.id === currentField.id}
              />
            ))
          ) : (
            <NavbarSelect />
          )}
        </ControlContext.Provider>
      )
    }
    render(
      <StrictMode>
        <IntlProvider locale="is" defaultLocale="is">
          <Form />
        </IntlProvider>
      </StrictMode>,
    )
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'Velja reiti af fyrri skjám til að senda svör með beiðni',
      }),
    )
    expect(screen.getAllByRole('checkbox')).toHaveLength(3)
    expect(screen.queryByRole('checkbox', { name: 'Current field' })).toBeNull()
    expect(
      screen.queryByRole('checkbox', { name: 'Same screen answer' }),
    ).toBeNull()
    expect(screen.queryByRole('checkbox', { name: 'Later answer' })).toBeNull()
    const previous = screen.getByRole('checkbox', {
      name: 'Previous answer',
    }) as HTMLInputElement
    expect(previous.checked).toBe(true)
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Earlier section answer' }),
    )
    expect(updateActiveItem).toHaveBeenLastCalledWith({
      type,
      data: expect.objectContaining(
        type === 'Field'
          ? {
              fieldSettings: {
                shouldPopulate: true,
                inputFieldIds: ['previous-field', 'earlier-field'],
              },
            }
          : {
              shouldValidate: true,
              inputFieldIds: ['previous-field', 'earlier-field'],
            },
      ),
    })
    if (type === 'Screen') {
      expect(updateActiveItem).toHaveBeenCalledTimes(1)
    }
    fireEvent.click(previous)
    expect(previous.checked).toBe(false)
    if (type === 'Screen') {
      expect(updateActiveItem).toHaveBeenCalledTimes(2)
    }
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'Velja reiti af fyrri skjám til að senda svör með beiðni',
      }),
    )
    expect(
      (
        screen.getByRole('checkbox', {
          name: 'Earlier section answer',
        }) as HTMLInputElement
      ).disabled,
    ).toBe(true)
  },
)

const renderItem = (field: Partial<FormSystemField>, active: boolean) =>
  render(
    <ControlContext.Provider
      value={
        {
          control: { form: {}, isReadOnly: true },
          selectStatus: NavbarSelectStatus.OFF,
          openComponents: { sections: [], screens: [] },
        } as unknown as React.ContextType<typeof ControlContext>
      }
    >
      <NavComponent type="Field" data={createField(field)} active={active} />
    </ControlContext.Provider>,
  )

describe.each([false, true])('navigation with active=%s', (active) => {
  it.each(['', '   ', undefined])(
    'uses the description when the message name is %s',
    (name) => {
      renderItem(
        {
          id: 'message',
          fieldType: FieldTypesEnum.MESSAGE,
          name: { is: name },
          informationText: { is: 'Message description' },
        },
        active,
      )

      expect(screen.getByText('Message description')).toBeTruthy()
      expect(screen.getByTitle('Message description')).toBeTruthy()
    },
  )

  it('strips formatting and decodes entities in the fallback', () => {
    renderItem(
      {
        id: 'message',
        fieldType: FieldTypesEnum.MESSAGE,
        informationText: {
          is: '<em>Formatted</em> <strong>message</strong> &amp; text',
        },
      },
      active,
    )

    expect(screen.getByText('Formatted message & text')).toBeTruthy()
    expect(screen.getByTitle('Formatted message & text')).toBeTruthy()
  })

  it('keeps the message name when present', () => {
    renderItem(
      {
        id: 'message',
        fieldType: FieldTypesEnum.MESSAGE,
        name: { is: 'Message name' },
        informationText: { is: 'Message description' },
      },
      active,
    )

    expect(screen.getByText('Message name')).toBeTruthy()
    expect(screen.queryByText('Message description')).toBeNull()
  })

  it('does not use description fallback for other field types', () => {
    renderItem(
      {
        id: 'text',
        fieldType: FieldTypesEnum.TEXTBOX,
        name: { is: '' },
        informationText: { is: 'Text description' },
      },
      active,
    )

    expect(screen.queryByText('Text description')).toBeNull()
  })
})

const renderSumSelection = (fieldsToSum: string[] = [], isReadOnly = false) => {
  const controlDispatch = jest.fn()
  const updateActiveItem = jest.fn()
  const Form = () => {
    const [selectStatus, setSelectStatus] = useState(NavbarSelectStatus.OFF)
    const [openComponents, setOpenComponents] = useState({
      sections: ['section'],
      screens: ['screen', 'other-screen'],
    })
    const currentItem = createField({
      id: 'sum',
      screenId: 'screen',
      fieldType: FieldTypesEnum.ISK_SUMBOX,
      fieldSettings: { fieldsToSum },
    })
    const fields: FormSystemField[] = [
      createField({
        id: 'before',
        screenId: 'screen',
        fieldType: FieldTypesEnum.ISK_NUMBERBOX,
        name: { is: 'Before sum' },
      }),
      currentItem,
      createField({
        id: 'after',
        screenId: 'screen',
        fieldType: FieldTypesEnum.ISK_NUMBERBOX,
        name: { is: 'After sum' },
      }),
      createField({
        id: 'text',
        screenId: 'screen',
        fieldType: FieldTypesEnum.TEXTBOX,
      }),
      createField({
        id: 'other',
        screenId: 'other-screen',
        fieldType: FieldTypesEnum.ISK_NUMBERBOX,
      }),
    ]

    return (
      <ControlContext.Provider
        value={
          {
            control: {
              activeItem: { type: 'Field', data: currentItem },
              isReadOnly,
              form: {
                fields,
                sections: [{ id: 'section', sectionType: SectionTypes.INPUT }],
                screens: [
                  { id: 'screen', sectionId: 'section' },
                  { id: 'other-screen', sectionId: 'section' },
                ],
                dependencies: [{ parentProp: 'sum', childProps: ['text'] }],
              },
            },
            selectStatus,
            setSelectStatus,
            openComponents,
            setOpenComponents,
            controlDispatch,
            updateActiveItem,
          } as unknown as React.ContextType<typeof ControlContext>
        }
      >
        <IskSettings />
        {selectStatus === NavbarSelectStatus.OFF ? (
          fields.map((field) => (
            <NavComponent
              key={field.id}
              type="Field"
              data={field}
              active={field.id === currentItem.id}
            />
          ))
        ) : (
          <NavbarSelect />
        )}
      </ControlContext.Provider>
    )
  }
  render(<Form />)
  return { controlDispatch, updateActiveItem }
}

it('selects currency fields before and after the sum only on the same screen', () => {
  const { controlDispatch, updateActiveItem } = renderSumSelection()
  fireEvent.click(
    screen.getByRole('checkbox', { name: /^Velja reiti í samtölu/ }),
  )

  expect(screen.getAllByRole('checkbox')).toHaveLength(3)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Before sum' }))

  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'SET_ANY_FIELD_SETTING',
    payload: {
      property: 'fieldsToSum',
      value: ['before'],
      update: updateActiveItem,
    },
  })
  expect(screen.getByRole('checkbox', { name: 'After sum' })).toBeTruthy()
})

it('shows saved selections and removes an unchecked field ID', () => {
  const { controlDispatch, updateActiveItem } = renderSumSelection([
    'before',
    'after',
  ])
  fireEvent.click(
    screen.getByRole('checkbox', { name: /^Velja reiti í samtölu/ }),
  )

  const checkbox = screen.getByRole('checkbox', {
    name: 'Before sum',
  }) as HTMLInputElement
  expect(checkbox.checked).toBe(true)
  fireEvent.click(checkbox)

  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'SET_ANY_FIELD_SETTING',
    payload: {
      property: 'fieldsToSum',
      value: ['after'],
      update: updateActiveItem,
    },
  })
})

it('shows checked indicators for saved sum fields without entering selection mode', () => {
  const { controlDispatch } = renderSumSelection([
    'before',
    'after',
    'text',
    'other',
  ])

  for (const name of ['Before sum', 'After sum']) {
    const checkbox = screen.getByRole('checkbox', {
      name,
    }) as HTMLInputElement
    expect(checkbox.checked).toBe(true)
    expect(checkbox.disabled).toBe(true)
  }
  expect(screen.getAllByRole('checkbox')).toHaveLength(4)
  expect(controlDispatch).not.toHaveBeenCalled()
})

it('does not mark currency fields when no IDs are selected', () => {
  renderSumSelection()

  expect(screen.queryByRole('checkbox', { name: 'Before sum' })).toBeNull()
  expect(screen.queryByRole('checkbox', { name: 'After sum' })).toBeNull()
})

it('shows login-specific selection and saves input targets under the applicant type', () => {
  const formUpdate = jest.fn<IControlContext['formUpdate']>()
  const parentProp = ApplicantTypesEnum.LEGAL_GUARDIAN
  const Editor = () => {
    const context = useContext(ControlContext)
    const [control, controlDispatch] = useReducer(controlReducer, {
      ...context.control,
      activeItem: { type: 'Section', data: partiesStep },
      form: {
        ...context.control.form,
        sections: [
          { id: 'step', sectionType: SectionTypes.INPUT, name: { is: 'Step' } },
        ],
        screens: [{ id: 'screen', sectionId: 'step', name: { is: 'Screen' } }],
        fields: [createField({ name: { is: 'Answer' } })],
        dependencies: [
          { parentProp, childProps: ['screen'], isSelected: false },
        ],
      },
    })
    return (
      <ControlContext.Provider
        value={{
          ...context,
          applicantDependencyParent: parentProp,
          control,
          controlDispatch,
          formUpdate,
          openComponents: { sections: ['step'], screens: ['screen'] },
        }}
      >
        <NavbarSelect />
      </ControlContext.Provider>
    )
  }
  render(<Editor />)
  expect(screen.getByText('Aðilar')).toBeTruthy()
  expect(screen.getByRole('checkbox', { name: 'Step' })).toHaveProperty(
    'checked',
    false,
  )
  expect(screen.getByRole('checkbox', { name: 'Screen' })).toHaveProperty(
    'checked',
    true,
  )
  const checkbox = screen.getByRole('checkbox', { name: 'Answer' })
  fireEvent.click(checkbox)
  expect(checkbox).toHaveProperty('checked', true)
  expect(formUpdate).toHaveBeenLastCalledWith(
    expect.objectContaining({
      dependencies: [
        { parentProp, childProps: ['screen', 'field'], isSelected: false },
      ],
    }),
  )
})

it('marks only the selected login type’s saved targets with Tengja off', () => {
  const field = createField({ name: { is: 'Answer' } })
  const NavbarItem = ({ parent }: { parent: string }) => {
    const context = useContext(ControlContext)
    return (
      <ControlContext.Provider
        value={{
          ...context,
          selectedApplicantDependencyParent: parent,
          control: {
            ...context.control,
            activeItem: { type: 'Section', data: partiesStep },
            form: {
              ...context.control.form,
              dependencies: [
                {
                  parentProp: ApplicantTypesEnum.INDIVIDUAL,
                  childProps: [field.id],
                },
              ],
            },
          },
        }}
      >
        <NavComponent type="Field" data={field} active={false} />
      </ControlContext.Provider>
    )
  }
  const { rerender } = render(
    <NavbarItem parent={ApplicantTypesEnum.INDIVIDUAL} />,
  )
  const indicator = screen.getByRole('checkbox', { name: 'Answer' })
  expect(indicator).toHaveProperty('checked', true)
  expect(indicator).toHaveProperty('disabled', true)
  rerender(<NavbarItem parent={ApplicantTypesEnum.LEGAL_GUARDIAN} />)
  expect(screen.queryByRole('checkbox', { name: 'Answer' })).toBeNull()
})

it('leaves selection mode showing saved field IDs as checked indicators', () => {
  const { controlDispatch } = renderSumSelection(['before'])
  const toggle = screen.getByRole('checkbox', {
    name: /^Velja reiti í samtölu/,
  })
  fireEvent.click(toggle)
  fireEvent.click(toggle)

  const checkbox = screen.getByRole('checkbox', {
    name: 'Before sum',
  }) as HTMLInputElement
  expect(checkbox.checked).toBe(true)
  expect(checkbox.disabled).toBe(true)
  expect(controlDispatch).not.toHaveBeenCalled()
})

it('disables sum field selection for read-only forms', () => {
  renderSumSelection([], true)

  expect(
    (
      screen.getByRole('checkbox', {
        name: /^Velja reiti í samtölu/,
      }) as HTMLInputElement
    ).disabled,
  ).toBe(true)
})
