import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import { FormSystemField } from '@island.is/api/schema'
import {
  GET_REGISTRATION_STATUS,
  SET_REGISTRATION_PARTICIPANTS,
} from '@island.is/form-system/graphql'
import { Select } from '@island.is/island-ui/core'
import { render, waitFor } from '@testing-library/react'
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
    Input: () => null,
    LoadingDots: () => null,
    AlertMessage: ({ message }: { message: string }) => <p>{message}</p>,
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
) => {
  const Form = () => {
    const methods = useForm()
    return (
      <FormProvider {...methods}>
        <Registration
          item={item}
          isPreview={isPreview}
          state={{ application: { id: 'app-1' } }}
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

  it('allows the full count per registration when the slot has a waiting list', () => {
    renderRegistration(field([{ ...slot, allowWaitingList: true }]), true)

    expect(countOptions()).toHaveLength(5)
  })

  it('reserves a seat automatically when there is only one slot', async () => {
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
    const reserve = jest.fn(() => ({
      data: {
        setFormSystemRegistrationParticipants: status([
          {
            __typename: 'FormSystemRegistrationParticipant',
            id: 'participant-1',
            instanceId: 'instance-1',
            nationalId: null,
            name: '',
            contactInfo: null,
            status: 'RESERVED',
            position: null,
            reservedAt: new Date().toISOString(),
          },
        ]),
      },
    }))

    renderRegistration(field(), false, [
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
    ])

    await waitFor(() => expect(reserve).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(countOptions()).toHaveLength(2))
  })
})
