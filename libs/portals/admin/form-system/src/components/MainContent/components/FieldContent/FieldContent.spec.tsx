import { FieldTypesEnum } from '@island.is/form-system/enums'
import { Checkbox } from '@island.is/island-ui/core'
import { expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react'
import { ComponentProps, ReactNode, useContext } from 'react'
import { ControlContext } from '../../../../context/ControlContext'
import { FieldContent } from './FieldContent'

jest.mock('@island.is/form-system/ui', () =>
  jest.requireActual('@island.is/form-system/enums'),
)
jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Stack: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Checkbox: ({
    label,
    ariaLabel,
    checked,
    onChange,
  }: ComponentProps<typeof Checkbox>) => (
    <label>
      <input
        type="checkbox"
        aria-label={ariaLabel}
        checked={checked}
        onChange={onChange}
      />
      {label}
    </label>
  ),
  Divider: () => null,
  Input: () => null,
  ToggleSwitchCheckbox: () => null,
}))
jest.mock('../../MainContent.css', () => ({ identifierToggle: 'toggle' }))
jest.mock('../Preview/Preview', () => ({ Preview: () => null }))
jest.mock('./components/BaseInput', () => ({ BaseInput: () => null }))
jest.mock('./components/FieldSettings/FieldSettings', () => ({
  FieldSettings: () => null,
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
jest.mock('./components/ZendeskSettings/ZendeskSettings', () => ({
  ZendeskSettings: () => null,
}))

const renderFieldContent = (shouldPopulate = false) => {
  const controlDispatch = jest.fn()
  const updateActiveItem = jest.fn()
  const noop = () => undefined
  const TestFieldContent = () => {
    const context = useContext(ControlContext)
    return (
      <ControlContext.Provider
        value={{
          ...context,
          controlDispatch,
          updateActiveItem,
          control: {
            ...context.control,
            form: { ...context.control.form, submissionServiceUrl: 'service' },
            activeItem: {
              ...context.control.activeItem,
              data: {
                id: 'field',
                screenId: 'screen',
                name: { is: 'Field' },
                fieldType: FieldTypesEnum.TEXTBOX,
                isRequired: false,
                isPartOfMultiset: false,
                fieldSettings: { shouldPopulate },
              },
            },
          },
        }}
      >
        <FieldContent
          identifierEditingEnabled={false}
          setIdentifierEditingEnabled={noop}
          fieldPreviewEnabled={false}
          setFieldPreviewEnabled={noop}
        />
      </ControlContext.Provider>
    )
  }
  render(<TestFieldContent />)
  return { controlDispatch, updateActiveItem }
}

it.each([false, true])(
  'shows request connections only when shouldPopulate=%s is enabled',
  (shouldPopulate) => {
    renderFieldContent(shouldPopulate)
    expect(
      Boolean(
        screen.queryByText(
          'Velja reiti af fyrri skjám til að senda svör með beiðni',
        ),
      ),
    ).toBe(shouldPopulate)
  },
)

it('toggles POPULATE from the checkbox but not from its visible text', () => {
  const { controlDispatch, updateActiveItem } = renderFieldContent()
  const label = 'Sækja gögn þegar síða opnast (POPULATE)'

  fireEvent.click(screen.getByText(label))
  expect(controlDispatch).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('checkbox', { name: label }))
  expect(controlDispatch).toHaveBeenCalledWith({
    type: 'SET_ANY_FIELD_SETTING',
    payload: {
      property: 'shouldPopulate',
      value: true,
      update: updateActiveItem,
    },
  })
})
