import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import { FormSystemField } from '@island.is/api/schema'
import {
  GET_REGISTRATION_STATUS,
  SET_REGISTRATION_PARTICIPANTS,
} from '@island.is/form-system/graphql'
import { Input, Select } from '@island.is/island-ui/core'
import { act, render, screen, waitFor } from '@testing-library/react'
import { ReactNode } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { Registration } from './Registration'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
    formatDate: (value: Date) => value.toISOString(),
  }),
}))

jest.mock('@island.is/island-ui/core', () => {
  const Pass = ({ children }: { children?: ReactNode }) => <>{children}</>
  return {
    Select: jest.fn(() => null),
    Input: jest.fn(() => null),
    LoadingDots: () => null,
    Tag: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
    AlertMessage: ({
      message,
      action,
    }: {
      message: string
      action?: ReactNode
    }) => (
      <div>
        <p>{message}</p>
        {action}
      </div>
    ),
    Button: ({
      children,
      onClick,
    }: {
      children?: ReactNode
      onClick?: () => void
    }) => <button onClick={onClick}>{children}</button>,
    Text: Pass,
    Box: Pass,
    Stack: Pass,
    GridRow: Pass,
    GridColumn: Pass,
  }
})

const slot = {
  id: 'slot-1',
  instanceId: 'instance-1',
  startDate: null,
  endDate: null,
  location: 'Salur',
  maxParticipants: 2,
  maxParticipantsPerRegistration: 5,
  allowWaitingList: false,
}

const field = (slots = [slot]): FormSystemField => ({
  id: 'field-1',
  name: { is: 'Námskeið' },
  isRequired: true,
  registrationSlots: slots,
})

const renderRegistration = (
  item: FormSystemField,
  isPreview: boolean,
  mocks: MockedResponse[] = [],
  dispatch = jest.fn(),
) => {
  const Form = () => {
    const methods = useForm()
    return (
      <FormProvider {...methods}>
        <button onClick={() => methods.trigger()}>validate</button>
        <Registration
          item={item}
          isPreview={isPreview}
          state={{ application: { id: 'app-1' } }}
          dispatch={dispatch}
        />
      </FormProvider>
    )
  }
  render(
    <MockedProvider mocks={mocks}>
      <Form />
    </MockedProvider>,
  )
}

const countOptions = () =>
  (Select as unknown as jest.Mock).mock.calls
    .map(([props]) => props)
    .filter(({ name }) => name.endsWith('-registration-count'))
    .pop()?.options

beforeEach(() => jest.clearAllMocks())

describe('Registration', () => {
  it('caps the participant count at the available seats in the preview', () => {
    renderRegistration(field(), true)

    expect(countOptions()).toHaveLength(2)
  })

  it('fills preview participants with mock national ids and names', () => {
    renderRegistration(field(), true)

    const values = (Input as unknown as jest.Mock).mock.calls.map(
      ([props]) => props.value,
    )
    expect(values).toEqual(
      expect.arrayContaining(['010130-0180', 'Þátttakandi 1 (mock)']),
    )
  })

  it('marks the participants beyond the free seats as on the waiting list', () => {
    renderRegistration(
      field([{ ...slot, maxParticipants: 2, allowWaitingList: true }]),
      true,
    )
    const countSelect = (Select as unknown as jest.Mock).mock.calls
      .map(([props]) => props)
      .filter(({ name }) => name.endsWith('-registration-count'))
      .pop()

    act(() => countSelect.onChange({ value: 3, label: '3' }))

    expect(screen.getAllByText('Á biðlista')).toHaveLength(1)
    expect(
      screen.getByText(/Þátttakandinn verður skráður á biðlista/),
    ).toBeTruthy()
  })

  it('asks the user to reload when the status request fails', async () => {
    const [getStatus] = liveMocks(jest.fn())

    renderRegistration(field(), false, [
      { request: getStatus.request, error: new Error('Network error') },
    ])

    expect(
      await screen.findByText(
        'Ekki tókst að sækja lausar tímasetningar. Endurhladdu síðuna og reyndu aftur.',
      ),
    ).toBeTruthy()
    expect(screen.queryByText('Engar tímasetningar eru í boði')).toBeNull()
  })

  it('reserves expired seats again when the user asks for it', async () => {
    const expired = participant({ status: 'CANCELLED' })
    const renew = jest.fn(() => ({
      data: { setFormSystemRegistrationParticipants: status([participant()]) },
    }))
    const [getStatus, setParticipants] = liveMocks(renew)

    renderRegistration(field(), false, [
      {
        ...getStatus,
        result: {
          data: {
            formSystemRegistrationStatus: {
              ...status([expired]),
              reservationExpired: true,
            },
          },
        },
      },
      setParticipants,
    ])

    const button = await screen.findByText('Taka sætin frá aftur')
    expect(
      screen.getByText(/Tími til að staðfesta bókun er liðinn/),
    ).toBeTruthy()

    // Trying to continue shows the expired reservation as an error as well
    act(() => screen.getByText('validate').click())
    await waitFor(() =>
      expect(
        screen.getAllByText(/Tími til að staðfesta bókun er liðinn/),
      ).toHaveLength(2),
    )

    act(() => button.click())

    await waitFor(() => expect(renew).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(screen.queryByText('Taka sætin frá aftur')).toBeNull(),
    )
    await waitFor(() =>
      expect(
        screen.queryByText(/Tími til að staðfesta bókun er liðinn/),
      ).toBeNull(),
    )
  })

  it('allows the full count per registration when the slot has a waiting list', () => {
    renderRegistration(field([{ ...slot, allowWaitingList: true }]), true)

    expect(countOptions()).toHaveLength(5)
  })

  it('reserves a seat automatically when there is only one slot', async () => {
    const reserve = jest.fn(() => ({
      data: { setFormSystemRegistrationParticipants: status([participant()]) },
    }))

    const dispatch = jest.fn()

    renderRegistration(field(), false, liveMocks(reserve), dispatch)

    await waitFor(() => expect(reserve).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(countOptions()).toHaveLength(2))
    await waitFor(() =>
      expect(dispatch).toHaveBeenLastCalledWith({
        type: 'SET_FIELD_VALUES',
        payload: {
          id: 'field-1',
          values: [
            {
              id: expect.any(String),
              order: 0,
              json: {
                participantId: 'participant-1',
                name: null,
                nationalId: null,
                status: 'RESERVED',
                email: null,
                phoneNumber: null,
              },
            },
          ],
        },
      }),
    )
  })
})

const status = (participants: object[]) => ({
  __typename: 'FormSystemRegistrationStatus',
  fieldId: 'field-1',
  selectedSlotId: participants.length ? 'slot-1' : null,
  reservationExpired: false,
  slots: [
    {
      __typename: 'FormSystemRegistrationSlotAvailability',
      ...slot,
      availableSeats: 2 - participants.length,
      maxSelectable: 2,
    },
  ],
  participants,
})

const participant = (values: object = {}) => ({
  __typename: 'FormSystemRegistrationParticipant',
  id: 'participant-1',
  instanceId: 'instance-1',
  nationalId: null,
  name: '',
  contactInfo: null,
  status: 'RESERVED',
  position: null,
  reservedAt: '2026-12-28T12:00:00.000Z',
  ...values,
})

const liveMocks = (reserve: MockedResponse['result']): MockedResponse[] => [
  {
    request: {
      query: GET_REGISTRATION_STATUS,
      variables: { input: { applicationId: 'app-1', fieldId: 'field-1' } },
    },
    result: { data: { formSystemRegistrationStatus: status([]) } },
  },
  {
    request: {
      query: SET_REGISTRATION_PARTICIPANTS,
      variables: {
        input: {
          applicationId: 'app-1',
          fieldId: 'field-1',
          registrationSlotId: 'slot-1',
          participantCount: 1,
        },
      },
    },
    result: reserve,
  },
]
