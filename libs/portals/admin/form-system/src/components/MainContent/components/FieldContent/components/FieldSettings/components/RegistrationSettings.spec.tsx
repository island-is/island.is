import {
  FormSystemRegistrationSlot,
  FormSystemField,
} from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { beforeEach, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ReactNode, useContext, useReducer } from 'react'
import { ControlContext } from '../../../../../../../context/ControlContext'
import { controlReducer } from '../../../../../../../hooks/controlReducer'
import { RegistrationSettings } from './RegistrationSettings'

const mockCreateRegistrationSlot = jest.fn()
const mockUpdateRegistrationSlot = jest.fn()
const mockDeleteRegistrationSlot = jest.fn()

jest.mock('@island.is/form-system/graphql', () => ({
  CREATE_REGISTRATION_SLOT: 'CREATE_REGISTRATION_SLOT',
  UPDATE_REGISTRATION_SLOT: 'UPDATE_REGISTRATION_SLOT',
  DELETE_REGISTRATION_SLOT: 'DELETE_REGISTRATION_SLOT',
}))

jest.mock('@apollo/client', () => ({
  useMutation: (mutation: string) => [
    {
      CREATE_REGISTRATION_SLOT: mockCreateRegistrationSlot,
      UPDATE_REGISTRATION_SLOT: mockUpdateRegistrationSlot,
      DELETE_REGISTRATION_SLOT: mockDeleteRegistrationSlot,
    }[mutation],
    { loading: false },
  ],
}))

jest.mock('@island.is/form-system/ui', () => ({
  m: { chooseDate: { id: 'chooseDate', defaultMessage: 'Veldu dagsetningu' } },
}))

jest.mock('react-intl', () => ({
  useIntl: () => ({
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
  }),
}))

jest.mock('@island.is/island-ui/core', () => {
  const Wrapper = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  )
  return {
    Box: Wrapper,
    Stack: Wrapper,
    GridRow: Wrapper,
    GridColumn: Wrapper,
    Text: Wrapper,
    toast: { error: jest.fn() },
    Button: ({
      children,
      onClick,
      disabled,
    }: {
      children: ReactNode
      onClick: () => void
      disabled?: boolean
    }) => (
      <button onClick={onClick} disabled={disabled}>
        {children}
      </button>
    ),
    Checkbox: ({
      label,
      checked,
      onChange,
    }: {
      label: string
      checked: boolean
      onChange: (e: { target: { checked: boolean } }) => void
    }) => (
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(e) => onChange({ target: { checked: e.target.checked } })}
      />
    ),
    Input: ({
      label,
      value,
      onChange,
    }: {
      label: string
      value: string | number
      onChange: (e: { target: { value: string } }) => void
    }) => (
      <input
        aria-label={label}
        value={value}
        onChange={(e) => onChange({ target: { value: e.target.value } })}
      />
    ),
    DatePicker: ({ label }: { label: string }) => <span>{label}</span>,
  }
})

const existingRegistrationSlot: FormSystemRegistrationSlot = {
  id: 'slot-1',
  instanceId: 'course-1',
  time: '2027-01-15T13:00:00.000Z',
  location: 'Reykjavík',
  maxParticipants: 20,
  allowWaitingList: true,
}

const renderSettings = (registrationSlots: FormSystemRegistrationSlot[]) => {
  const field: FormSystemField = {
    id: 'registration',
    name: { is: 'Námskeið' },
    screenId: 'screen',
    isRequired: false,
    fieldType: FieldTypesEnum.REGISTRATION,
    fieldSettings: { typeId: 'course' },
    registrationSlots,
  }
  let latestRegistrationSlots: FormSystemRegistrationSlot[] = registrationSlots
  const Settings = () => {
    const defaults = useContext(ControlContext)
    const [control, dispatch] = useReducer(controlReducer, {
      ...defaults.control,
      activeItem: { type: 'Field', data: field },
      form: { ...defaults.control.form, fields: [field] },
      isReadOnly: false,
    })
    latestRegistrationSlots = ((control.activeItem.data as FormSystemField)
      .registrationSlots ?? []) as FormSystemRegistrationSlot[]
    return (
      <ControlContext.Provider
        value={{
          ...defaults,
          control,
          controlDispatch: dispatch,
          updateActiveItem: jest.fn(),
          queueItemSave: (_id, save) => save(),
        }}
      >
        <RegistrationSettings />
      </ControlContext.Provider>
    )
  }
  render(<Settings />)
  return { getRegistrationSlots: () => latestRegistrationSlots }
}

beforeEach(() => {
  mockCreateRegistrationSlot.mockReset()
  mockUpdateRegistrationSlot.mockReset().mockResolvedValue({} as never)
  mockDeleteRegistrationSlot.mockReset().mockResolvedValue({} as never)
})

it('adds a new date that copies location, limit and waiting list from the previous one', async () => {
  mockCreateRegistrationSlot.mockResolvedValue({
    data: {
      createFormSystemRegistrationSlot: {
        id: 'slot-2',
        instanceId: '',
        time: null,
        location: '',
        maxParticipants: null,
        allowWaitingList: false,
      },
    },
  } as never)
  const { getRegistrationSlots } = renderSettings([existingRegistrationSlot])

  fireEvent.click(screen.getByText('Bæta við dagsetningu'))

  const copied = {
    instanceId: '',
    time: null,
    location: 'Reykjavík',
    maxParticipants: 20,
    allowWaitingList: true,
  }
  await waitFor(() =>
    expect(mockUpdateRegistrationSlot).toHaveBeenCalledWith({
      variables: { input: { id: 'slot-2', updateRegistrationSlotDto: copied } },
    }),
  )
  expect(mockCreateRegistrationSlot).toHaveBeenCalledWith({
    variables: {
      input: { createRegistrationSlotDto: { fieldId: 'registration' } },
    },
  })
  expect(getRegistrationSlots()).toEqual([
    existingRegistrationSlot,
    { id: 'slot-2', ...copied },
  ])
})

it('saves each registration slot separately and removes deleted ones', async () => {
  const second = {
    ...existingRegistrationSlot,
    id: 'slot-2',
    allowWaitingList: false,
  }
  const { getRegistrationSlots } = renderSettings([
    existingRegistrationSlot,
    second,
  ])

  fireEvent.click(
    screen.getAllByLabelText('Leyfa skráningu á biðlista')[1] as HTMLElement,
  )
  await waitFor(() =>
    expect(mockUpdateRegistrationSlot).toHaveBeenCalledWith({
      variables: {
        input: {
          id: 'slot-2',
          updateRegistrationSlotDto: expect.objectContaining({
            allowWaitingList: true,
          }),
        },
      },
    }),
  )
  expect(getRegistrationSlots()[0].allowWaitingList).toBe(true)

  fireEvent.click(screen.getAllByText('Eyða')[0] as HTMLElement)
  await waitFor(() =>
    expect(getRegistrationSlots().map((e) => e.id)).toEqual(['slot-2']),
  )
  expect(mockDeleteRegistrationSlot).toHaveBeenCalledWith({
    variables: { input: { id: 'slot-1' } },
  })
})
