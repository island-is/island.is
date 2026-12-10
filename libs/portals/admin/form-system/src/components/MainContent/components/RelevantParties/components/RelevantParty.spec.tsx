import { FormSystemField } from '@island.is/api/schema'
import { fireEvent, render, screen } from '@testing-library/react'
import { InputHTMLAttributes, ReactNode, useContext, useState } from 'react'
import { ControlContext } from '../../../../../context/ControlContext'
import { RelevantParty } from './RelevantParty'

const mockUpdateField = jest.fn().mockResolvedValue({})
const mockControlDispatch = jest.fn()

jest.mock('@apollo/client', () => ({
  useMutation: () => [mockUpdateField],
}))
jest.mock('@island.is/form-system/graphql', () => ({
  UPDATE_FIELD: 'UPDATE_FIELD',
  CREATE_FORM_DELEGATION: 'CREATE_FORM_DELEGATION',
  DELETE_FORM_DELEGATION: 'DELETE_FORM_DELEGATION',
}))
jest.mock('@island.is/form-system/ui', () => ({
  m: { englishTranslation: { defaultMessage: 'English translation' } },
}))
jest.mock('react-intl', () => ({
  useIntl: () => ({
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
  }),
}))
jest.mock('@island.is/island-ui/core', () => {
  const { forwardRef } = jest.requireActual<typeof import('react')>('react')
  const Container = ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  )
  return {
    Box: Container,
    GridColumn: Container,
    GridRow: Container,
    Stack: Container,
    Text: Container,
    Checkbox: () => null,
    Input: forwardRef<
      HTMLInputElement,
      InputHTMLAttributes<HTMLInputElement> & { label: string }
    >(({ label, name, value, onChange, onFocus, onBlur, readOnly }, ref) => (
      <label>
        {label}
        <input
          ref={ref}
          name={name}
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
          readOnly={readOnly}
        />
      </label>
    )),
  }
})

const applicant: FormSystemField = {
  id: 'applicant',
  screenId: 'screen',
  isPartOfMultiset: false,
  isRequired: true,
  name: { is: 'Umsækjandi', en: 'Applicant' },
  fieldSettings: { applicantType: 'INDIVIDUAL' },
}

const Harness = ({ isReadOnly = false }: { isReadOnly?: boolean }) => {
  const defaults = useContext(ControlContext)
  const [field, setField] = useState(applicant)
  const [focus, setFocus] = useState('')
  return (
    <ControlContext.Provider
      value={{
        ...defaults,
        control: {
          ...defaults.control,
          isReadOnly,
          form: { ...defaults.control.form, id: 'form', fields: [field] },
        },
        focus,
        setFocus,
        controlDispatch: (action) => {
          mockControlDispatch(action)
          if (action.type === 'CHANGE_APPLICANT_NAME') {
            const { lang, newValue } = action.payload
            setField((previous) => ({
              ...previous,
              name: { ...previous.name, [lang]: newValue },
            }))
          }
        },
      }}
    >
      <RelevantParty
        applicantType={{ id: 'INDIVIDUAL', description: { is: 'Heading' } }}
        relevantApplicant={field}
      />
    </ControlContext.Provider>
  )
}

const autofill = (input: HTMLElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  if (!setter) throw new Error('Missing input value setter')
  setter.call(input, value)
}

beforeEach(() => {
  jest.clearAllMocks()
})

it.each([
  ['both names', 'Nýr umsækjandi', 'New applicant'],
  ['only the English name', 'Umsækjandi', 'New applicant'],
  ['a cleared English name', 'Nýr umsækjandi', ''],
])('saves %s on Icelandic blur without English change events', (_, is, en) => {
  render(<Harness />)
  const icelandic = screen.getByLabelText('Heading')
  const english = screen.getByLabelText('English translation')

  fireEvent.focus(icelandic)
  autofill(icelandic, is)
  autofill(english, en)
  fireEvent.blur(icelandic)

  expect(mockUpdateField).toHaveBeenCalledTimes(1)
  expect(mockUpdateField).toHaveBeenCalledWith({
    variables: {
      input: {
        id: applicant.id,
        updateFieldDto: { name: { is, en } },
      },
    },
  })
  expect(mockControlDispatch).toHaveBeenCalledWith({
    type: 'CHANGE_APPLICANT_NAME',
    payload: { id: applicant.id, lang: 'en', newValue: en },
  })
  expect((english as HTMLInputElement).value).toBe(en)
})

it('preserves the English translation when editing only Icelandic', () => {
  render(<Harness />)
  const icelandic = screen.getByLabelText('Heading')
  fireEvent.focus(icelandic)
  fireEvent.change(icelandic, { target: { value: 'Nýr umsækjandi' } })
  fireEvent.blur(icelandic)

  expect(mockUpdateField).toHaveBeenCalledWith({
    variables: {
      input: {
        id: applicant.id,
        updateFieldDto: {
          name: { is: 'Nýr umsækjandi', en: 'Applicant' },
        },
      },
    },
  })
})

it('continues saving manual English edits on English blur', () => {
  render(<Harness />)
  const english = screen.getByLabelText('English translation')
  fireEvent.focus(english)
  fireEvent.change(english, { target: { value: 'New applicant' } })
  fireEvent.blur(english)

  expect(mockUpdateField).toHaveBeenCalledWith({
    variables: {
      input: {
        id: applicant.id,
        updateFieldDto: {
          name: { is: 'Umsækjandi', en: 'New applicant' },
        },
      },
    },
  })
})

it.each(['Heading', 'English translation'])(
  'keeps the caret in the middle when editing %s',
  (label) => {
    render(<Harness />)
    const input = screen.getByLabelText<HTMLInputElement>(label)
    fireEvent.focus(input)

    const original = input.value
    const inserted = original.slice(0, 3) + 'x' + original.slice(3)
    fireEvent.input(input, {
      target: { value: inserted, selectionStart: 4, selectionEnd: 4 },
    })

    expect(input.value).toBe(inserted)
    expect(input.selectionStart).toBe(4)
    expect(input.selectionEnd).toBe(4)

    fireEvent.input(input, {
      target: { value: original, selectionStart: 3, selectionEnd: 3 },
    })

    expect(input.value).toBe(original)
    expect(input.selectionStart).toBe(3)
    expect(input.selectionEnd).toBe(3)
    expect(mockUpdateField).not.toHaveBeenCalled()
  },
)

it.each([false, true])(
  'does not save unchanged headings (read-only: %s)',
  (isReadOnly) => {
    render(<Harness isReadOnly={isReadOnly} />)
    const icelandic = screen.getByLabelText('Heading')
    fireEvent.focus(icelandic)
    fireEvent.blur(icelandic)

    expect(mockUpdateField).not.toHaveBeenCalled()
  },
)
