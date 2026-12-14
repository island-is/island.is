import { FormSystemField } from '@island.is/api/schema'
import { toast } from '@island.is/island-ui/core'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { InputHTMLAttributes, ReactNode, useContext, useState } from 'react'
import { ControlContext } from '../../../../../context/ControlContext'
import { useApplicantNames } from '../useApplicantNames'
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
  m: {
    englishTranslation: { defaultMessage: 'English translation' },
    saveApplicantNameError: { defaultMessage: 'Could not save applicant name' },
  },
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
    toast: { error: jest.fn() },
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

const Party = ({ field, show }: { field: FormSystemField; show: boolean }) => {
  const applicantNames = useApplicantNames()
  return show ? (
    <RelevantParty
      applicantType={{ id: 'INDIVIDUAL', description: { is: 'Heading' } }}
      relevantApplicant={field}
      applicantNames={applicantNames}
    />
  ) : null
}

const Harness = ({
  isReadOnly = false,
  show = true,
}: {
  isReadOnly?: boolean
  show?: boolean
}) => {
  const defaults = useContext(ControlContext)
  const [field, setField] = useState(applicant)
  return (
    <ControlContext.Provider
      value={{
        ...defaults,
        control: {
          ...defaults.control,
          isReadOnly,
          form: { ...defaults.control.form, id: 'form', fields: [field] },
        },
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
      <Party field={field} show={show} />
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
])(
  'saves %s on Icelandic blur without English change events',
  async (_, is, en) => {
    render(<Harness />)
    const icelandic = screen.getByLabelText('Heading')
    const english = screen.getByLabelText('English translation')

    fireEvent.focus(icelandic)
    autofill(icelandic, is)
    autofill(english, en)
    await act(async () => fireEvent.blur(icelandic))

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
  },
)

it('preserves the English translation when editing only Icelandic', async () => {
  render(<Harness />)
  const icelandic = screen.getByLabelText('Heading')
  fireEvent.focus(icelandic)
  fireEvent.change(icelandic, { target: { value: 'Nýr umsækjandi' } })
  await act(async () => fireEvent.blur(icelandic))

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

it('continues saving manual English edits on English blur', async () => {
  render(<Harness />)
  const english = screen.getByLabelText('English translation')
  fireEvent.focus(english)
  fireEvent.change(english, { target: { value: 'New applicant' } })
  await act(async () => fireEvent.blur(english))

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

it('keeps the pending heading and a newer draft across a panel remount', async () => {
  let finishSave: (value: object) => void = () => {
    throw new Error('Save did not start')
  }
  mockUpdateField.mockReturnValueOnce(
    new Promise((resolve) => {
      finishSave = resolve
    }),
  )
  const { rerender } = render(<Harness />)
  const english = screen.getByLabelText<HTMLInputElement>('English translation')
  fireEvent.change(english, { target: { value: 'New applicant' } })
  await act(async () => fireEvent.blur(english))

  rerender(<Harness show={false} />)
  rerender(<Harness />)
  expect(
    screen.getByLabelText<HTMLInputElement>('English translation').value,
  ).toBe('New applicant')
  const icelandic = screen.getByLabelText<HTMLInputElement>('Heading')
  fireEvent.change(icelandic, { target: { value: 'Nýr umsækjandi' } })
  await act(async () => finishSave({}))

  expect(icelandic.value).toBe('Nýr umsækjandi')
  await act(async () => fireEvent.blur(icelandic))
  expect(mockUpdateField).toHaveBeenCalledTimes(2)
  expect(mockUpdateField).toHaveBeenLastCalledWith({
    variables: {
      input: {
        id: applicant.id,
        updateFieldDto: {
          name: { is: 'Nýr umsækjandi', en: 'New applicant' },
        },
      },
    },
  })
})

it('keeps both autofilled headings editable and retries them after a failed save', async () => {
  mockUpdateField.mockRejectedValueOnce(new Error('Save failed'))
  render(<Harness />)
  const icelandic = screen.getByLabelText<HTMLInputElement>('Heading')
  const english = screen.getByLabelText<HTMLInputElement>('English translation')
  const is = 'Nýr umsækjandi'
  const en = 'New applicant'

  fireEvent.focus(icelandic)
  autofill(icelandic, is)
  autofill(english, en)
  fireEvent.blur(icelandic)

  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith('Could not save applicant name'),
  )
  expect(mockControlDispatch).not.toHaveBeenCalled()
  expect(icelandic.value).toBe(is)
  expect(english.value).toBe(en)

  fireEvent.focus(english)
  await act(async () => fireEvent.blur(english))
  expect(mockUpdateField).toHaveBeenCalledTimes(2)
  expect(mockUpdateField).toHaveBeenLastCalledWith({
    variables: {
      input: {
        id: applicant.id,
        updateFieldDto: { name: { is, en } },
      },
    },
  })
  expect(mockControlDispatch).toHaveBeenCalledTimes(2)

  fireEvent.focus(icelandic)
  await act(async () => fireEvent.blur(icelandic))
  expect(mockUpdateField).toHaveBeenCalledTimes(2)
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
  async (isReadOnly) => {
    render(<Harness isReadOnly={isReadOnly} />)
    const icelandic = screen.getByLabelText('Heading')
    fireEvent.focus(icelandic)
    await act(async () => fireEvent.blur(icelandic))

    expect(mockUpdateField).not.toHaveBeenCalled()
  },
)
