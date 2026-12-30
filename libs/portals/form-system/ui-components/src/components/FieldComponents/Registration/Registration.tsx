import { ApolloError, useMutation, useQuery } from '@apollo/client'
import {
  FormSystemField,
  FormSystemRegistrationParticipant,
  FormSystemRegistrationStatus,
} from '@island.is/api/schema'
import {
  GET_REGISTRATION_STATUS,
  IDENTITY_QUERY,
  SET_REGISTRATION_PARTICIPANTS,
  UPDATE_REGISTRATION_PARTICIPANT,
} from '@island.is/form-system/graphql'
import {
  AlertMessage,
  Box,
  Button,
  GridColumn as Column,
  Input,
  LoadingDots,
  GridRow as Row,
  Select,
  Stack,
  Tag,
  Text,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Dispatch, ReactNode, useEffect, useRef, useState } from 'react'
import { useController, useFormContext } from 'react-hook-form'
import { v4 as uuid } from 'uuid'
import { RegistrationParticipantStatus } from '@island.is/form-system/shared'
import { Action, ApplicationState, FieldTypesEnum, m } from '../../../lib'
import { previewMockData } from '../../../lib/previewMockData'

// Matches RESERVATION_TIMEOUT_MINUTES in the form-system service.
const RESERVATION_MINUTES = 15

interface Props {
  item: FormSystemField
  state?: Partial<Pick<ApplicationState, 'application'>>
  isPreview?: boolean
  dispatch?: Dispatch<Action>
}

const mockParticipants =
  previewMockData[FieldTypesEnum.REGISTRATION].participants

const mockParticipant = (index: number) =>
  mockParticipants[index % mockParticipants.length]

interface SlotOption {
  id: string
  startDate?: string | null
  endDate?: string | null
  location?: string | null
  maxParticipantsPerRegistration: number
  allowWaitingList?: boolean | null
  availableSeats?: number | null
  maxSelectable: number
}

interface ParticipantRow {
  id: string
  nationalId?: string | null
  name: string
  status?: string
}

const isOnWaitingList = ({ status }: ParticipantRow) =>
  status === RegistrationParticipantStatus.WAITING_LIST

export const Registration = ({
  item,
  state,
  isPreview = false,
  dispatch,
}: Props) =>
  isPreview ? (
    <RegistrationPreview item={item} />
  ) : (
    <RegistrationLive
      item={item}
      applicationId={state?.application?.id}
      dispatch={dispatch}
    />
  )

const participantJson = (participant: FormSystemRegistrationParticipant) => ({
  participantId: participant.id,
  name: participant.name || null,
  nationalId: participant.nationalId ?? null,
  status: participant.status,
  email: participant.contactInfo?.email ?? null,
  phoneNumber: participant.contactInfo?.phone ?? null,
})

const valueKeys = [
  'participantId',
  'name',
  'nationalId',
  'status',
  'email',
  'phoneNumber',
] as const

// Each participant becomes one value, like multiset values, saved with the
// rest of the screen. Only the participant id is stored, the other details
// keep the summary up to date without reloading the application.
const toFieldValues = (
  participants: FormSystemRegistrationParticipant[],
  current: FormSystemField['values'],
) =>
  participants.map((participant, order) => ({
    id: current?.[order]?.id ?? uuid(),
    order,
    json: participantJson(participant),
  }))

const valuesMatch = (
  participants: FormSystemRegistrationParticipant[],
  current: FormSystemField['values'],
) =>
  participants.length === (current?.length ?? 0) &&
  participants.every((participant, index) => {
    const json = participantJson(participant)
    return valueKeys.every(
      (key) => (current?.[index]?.json?.[key] ?? null) === json[key],
    )
  })

const RegistrationLive = ({
  item,
  applicationId,
  dispatch,
}: {
  item: FormSystemField
  applicationId?: string
  dispatch?: Dispatch<Action>
}) => {
  const { formatMessage } = useLocale()
  const [status, setStatus] = useState<FormSystemRegistrationStatus>()
  const [error, setError] = useState<string>()
  const autoSelected = useRef(false)
  const variables = { input: { applicationId, fieldId: item.id } }

  // Fetching the status also expires stale reservations on the server, so
  // seat counts are always current when the field is shown.
  const { loading, refetch } = useQuery(GET_REGISTRATION_STATUS, {
    variables,
    skip: !applicationId,
    fetchPolicy: 'network-only',
    onCompleted: (data) => setStatus(data?.formSystemRegistrationStatus),
    onError: () => setError(formatMessage(m.registrationFetchFailed)),
  })
  const [setParticipants, { loading: saving }] = useMutation(
    SET_REGISTRATION_PARTICIPANTS,
  )

  const choose = async (
    registrationSlotId: string,
    participantCount: number,
  ) => {
    setError(undefined)
    try {
      const { data } = await setParticipants({
        variables: {
          input: {
            applicationId,
            fieldId: item.id,
            registrationSlotId,
            participantCount,
          },
        },
      })
      setStatus(data?.setFormSystemRegistrationParticipants)
    } catch {
      setError(formatMessage(m.registrationUpdateFailed))
      const { data } = await refetch(variables)
      setStatus(data?.formSystemRegistrationStatus)
    }
  }

  useEffect(() => {
    if (!status || autoSelected.current) return
    const [onlySlot, ...rest] = status.slots
    if (
      onlySlot &&
      rest.length === 0 &&
      status.participants.length === 0 &&
      onlySlot.maxSelectable > 0
    ) {
      autoSelected.current = true
      void choose(onlySlot.id, 1)
    }
  }, [status])

  useEffect(() => {
    if (!status || !dispatch || valuesMatch(status.participants, item.values)) {
      return
    }
    dispatch({
      type: 'SET_FIELD_VALUES',
      payload: {
        id: item.id,
        values: toFieldValues(status.participants, item.values),
      },
    })
  }, [dispatch, item.id, item.values, status])

  const updateParticipant = (updated: FormSystemRegistrationParticipant) =>
    setStatus(
      (current) =>
        current && {
          ...current,
          participants: current.participants.map((participant) =>
            participant.id === updated.id ? updated : participant,
          ),
        },
    )

  if (loading && !status) {
    return <LoadingDots />
  }

  // Without a status there is nothing to choose from, so a failed request is
  // shown instead of an empty list of slots.
  if (!status) {
    return error ? <AlertMessage type="error" message={error} /> : null
  }

  return (
    <RegistrationView
      item={item}
      slots={status.slots}
      selectedSlotId={status.selectedSlotId ?? undefined}
      participants={status.participants}
      reservationExpired={status.reservationExpired}
      busy={saving}
      errorMessage={error}
      onChange={choose}
      onRenew={() =>
        status.selectedSlotId &&
        choose(status.selectedSlotId, status.participants.length)
      }
      renderParticipant={(participant, index) => (
        <LiveParticipantInput
          key={participant.id}
          fieldId={item.id}
          participant={participant}
          index={index}
          onUpdated={updateParticipant}
        />
      )}
    />
  )
}

// The admin preview has no application, so it only reflects the slot
// settings and never reserves seats.
const RegistrationPreview = ({ item }: { item: FormSystemField }) => {
  const slots: SlotOption[] = (item.registrationSlots ?? []).flatMap((slot) =>
    slot
      ? [
          {
            ...slot,
            availableSeats: slot.maxParticipants ?? null,
            maxSelectable:
              slot.maxParticipants == null || slot.allowWaitingList
                ? slot.maxParticipantsPerRegistration
                : Math.min(
                    slot.maxParticipantsPerRegistration,
                    slot.maxParticipants,
                  ),
          },
        ]
      : [],
  )
  const [selection, setSelection] = useState<{
    slotId: string
    count: number
  }>()
  const selectedSlotId =
    selection?.slotId ?? (slots.length === 1 ? slots[0].id : undefined)
  const count = selection?.count ?? (selectedSlotId ? 1 : 0)
  const selectedSlot = slots.find(({ id }) => id === selectedSlotId)
  const participants: ParticipantRow[] = Array.from(
    { length: count },
    (_, index) => ({
      id: `preview-${index}`,
      ...mockParticipant(index),
      status:
        selectedSlot?.allowWaitingList &&
        selectedSlot.availableSeats != null &&
        index >= selectedSlot.availableSeats
          ? RegistrationParticipantStatus.WAITING_LIST
          : RegistrationParticipantStatus.RESERVED,
    }),
  )

  return (
    <RegistrationView
      item={item}
      slots={slots}
      selectedSlotId={selectedSlotId}
      participants={participants}
      reservationExpired={false}
      onChange={(slotId, participantCount) =>
        setSelection({ slotId, count: participantCount })
      }
      renderParticipant={(participant, index) => (
        <ParticipantFields
          key={participant.id}
          fieldId={item.id}
          index={index}
          nationalId={formatNationalId(participant.nationalId ?? '')}
          name={participant.name}
          onWaitingList={isOnWaitingList(participant)}
          readOnly
        />
      )}
    />
  )
}

interface ViewProps {
  item: FormSystemField
  slots: SlotOption[]
  selectedSlotId?: string
  participants: ParticipantRow[]
  reservationExpired: boolean
  busy?: boolean
  errorMessage?: string
  onChange: (slotId: string, participantCount: number) => void
  onRenew?: () => void
  renderParticipant: (participant: ParticipantRow, index: number) => ReactNode
}

const RegistrationView = ({
  item,
  slots,
  selectedSlotId,
  participants,
  reservationExpired,
  busy = false,
  errorMessage,
  onChange,
  onRenew,
  renderParticipant,
}: ViewProps) => {
  const { formatMessage, formatDate } = useLocale()
  const label = (slot: SlotOption) => slotLabel(slot, formatDate)
  const { control, trigger } = useFormContext()
  const selectedSlot = slots.find(({ id }) => id === selectedSlotId)
  const count = participants.length

  // The validate rule reads the latest participants through a ref because
  // react-hook-form may call it with a rule registered on an earlier render.
  const latest = useRef({ participants, reservationExpired })
  latest.current = { participants, reservationExpired }
  const validationName = `${item.id}.registration`
  const { fieldState } = useController({
    control,
    name: validationName,
    defaultValue: '',
    rules: {
      validate: () => {
        const { participants, reservationExpired } = latest.current
        if (reservationExpired) {
          return formatMessage(m.registrationReservationExpired)
        }
        if (item.isRequired && participants.length === 0) {
          return formatMessage(m.required)
        }
        if (participants.some(({ nationalId }) => !nationalId)) {
          return formatMessage(m.registrationParticipantsIncomplete)
        }
        return true
      },
    },
  })

  // Once an error is shown, check again when the registration changes, for
  // example after the seats have been reserved again.
  const hasError = !!fieldState.error
  const registrationKey = `${reservationExpired}:${participants
    .map(({ id, nationalId }) => `${id}=${nationalId ?? ''}`)
    .join(',')}`
  useEffect(() => {
    if (hasError) void trigger(validationName)
  }, [hasError, registrationKey, trigger, validationName])

  if (slots.length === 0) {
    return <Text>{formatMessage(m.registrationNoSlots)}</Text>
  }

  const seatsLabel = (slot: SlotOption) => {
    if (slot.availableSeats == null) return undefined
    if (slot.availableSeats > 0) {
      return formatMessage(m.registrationSeatsAvailable, {
        count: slot.availableSeats,
      })
    }
    return slot.allowWaitingList
      ? formatMessage(m.registrationWaitingList)
      : formatMessage(m.registrationFull)
  }

  const slotOptions = slots.map((slot) => ({
    value: slot.id,
    label: label(slot),
    description: seatsLabel(slot),
    disabled: slot.maxSelectable < 1 && slot.id !== selectedSlotId,
  }))
  const maxCount = selectedSlot
    ? Math.max(selectedSlot.maxSelectable, count)
    : 0
  const countOptions = Array.from({ length: maxCount }, (_, index) => ({
    value: index + 1,
    label: String(index + 1),
  }))
  const waitingListCount = participants.filter(isOnWaitingList).length

  return (
    <Stack space={2}>
      {slots.length > 1 && (
        <Select
          name={`${item.id}-registration-slot`}
          label={formatMessage(m.registrationChooseSlot)}
          placeholder={formatMessage(m.select)}
          backgroundColor="blue"
          options={slotOptions}
          value={slotOptions.find(({ value }) => value === selectedSlotId)}
          isDisabled={busy}
          onChange={(option) => option && onChange(option.value, 1)}
        />
      )}
      {slots.length === 1 && (
        <Box>
          <Text fontWeight="semiBold">{label(slots[0])}</Text>
          {seatsLabel(slots[0]) && (
            <Text variant="small">{seatsLabel(slots[0])}</Text>
          )}
        </Box>
      )}
      {selectedSlot && selectedSlot.maxParticipantsPerRegistration > 1 && (
        <Select
          name={`${item.id}-registration-count`}
          label={formatMessage(m.registrationParticipantCount)}
          placeholder={formatMessage(m.select)}
          backgroundColor="blue"
          options={countOptions}
          value={countOptions.find(({ value }) => value === count)}
          isDisabled={busy}
          onChange={(option) =>
            option && onChange(selectedSlot.id, option.value)
          }
        />
      )}
      {busy && <LoadingDots />}
      {participants.map(renderParticipant)}
      {waitingListCount > 0 && (
        <AlertMessage
          type="warning"
          message={formatMessage(m.registrationWaitingListNotice, {
            count: waitingListCount,
          })}
        />
      )}
      {reservationExpired ? (
        <AlertMessage
          type="warning"
          message={formatMessage(m.registrationReservationExpired)}
          action={
            onRenew && (
              <Button
                variant="text"
                size="small"
                disabled={busy}
                onClick={onRenew}
              >
                {formatMessage(m.registrationRenewReservation)}
              </Button>
            )
          }
        />
      ) : (
        count > 0 && (
          <Text variant="small">
            {formatMessage(m.registrationReservationInfo, {
              minutes: RESERVATION_MINUTES,
            })}
          </Text>
        )
      )}
      {errorMessage && <AlertMessage type="error" message={errorMessage} />}
      {fieldState.error?.message && (
        <Text variant="small" color="red600">
          {fieldState.error.message}
        </Text>
      )}
    </Stack>
  )
}

const LiveParticipantInput = ({
  fieldId,
  participant,
  index,
  onUpdated,
}: {
  fieldId: string
  participant: ParticipantRow
  index: number
  onUpdated: (participant: FormSystemRegistrationParticipant) => void
}) => {
  const { formatMessage } = useLocale()
  const [nationalId, setNationalId] = useState(
    formatNationalId(participant.nationalId ?? ''),
  )
  const [error, setError] = useState<string>()
  const [update, { loading: saving }] = useMutation(
    UPDATE_REGISTRATION_PARTICIPANT,
  )
  const digits = nationalId.replace(/\D/g, '')
  const shouldLookup =
    digits.length === 10 && digits !== (participant.nationalId ?? '')

  const save = async (value: string | null, name: string) => {
    try {
      const { data } = await update({
        variables: { input: { id: participant.id, nationalId: value, name } },
      })
      setError(undefined)
      onUpdated(data?.updateFormSystemRegistrationParticipant)
    } catch (e) {
      setError(
        isConflict(e)
          ? formatMessage(m.registrationNationalIdTaken)
          : formatMessage(m.registrationParticipantSaveFailed),
      )
    }
  }

  const { loading: lookingUp } = useQuery(IDENTITY_QUERY, {
    variables: { input: { nationalId: digits } },
    fetchPolicy: 'cache-first',
    skip: !shouldLookup,
    onCompleted: (data) => {
      const name = data?.identity?.name
      if (name) {
        void save(digits, name)
      } else {
        setError(formatMessage(m.nationalIdLookupFailed))
      }
    },
    onError: () => setError(formatMessage(m.nationalIdLookupFailed)),
  })

  return (
    <ParticipantFields
      fieldId={fieldId}
      index={index}
      nationalId={nationalId}
      name={shouldLookup ? '' : participant.name}
      onWaitingList={isOnWaitingList(participant)}
      loading={lookingUp || saving}
      errorMessage={error}
      onNationalIdChange={(value) => {
        setError(undefined)
        setNationalId(value)
        if (participant.nationalId && value.replace(/\D/g, '').length < 10) {
          void save(null, '')
        }
      }}
    />
  )
}

const ParticipantFields = ({
  fieldId,
  index,
  nationalId,
  name,
  loading = false,
  errorMessage,
  readOnly = false,
  onWaitingList = false,
  onNationalIdChange,
}: {
  fieldId: string
  index: number
  nationalId: string
  name: string
  loading?: boolean
  errorMessage?: string
  readOnly?: boolean
  onWaitingList?: boolean
  onNationalIdChange?: (value: string) => void
}) => {
  const { formatMessage } = useLocale()
  return (
    <Box>
      <Box marginBottom={1} display="flex" alignItems="center" columnGap={2}>
        <Text variant="h5">
          {formatMessage(m.registrationParticipant, { number: index + 1 })}
        </Text>
        {onWaitingList && (
          <Tag variant="yellow" outlined disabled>
            {formatMessage(m.registrationStatusWaitingList)}
          </Tag>
        )}
      </Box>
      <Row>
        <Column span={['1/1', '1/1', '5/10']}>
          <Input
            name={`${fieldId}-registration-participant-${index}-national-id`}
            label={formatMessage(m.nationalId)}
            backgroundColor="blue"
            value={nationalId}
            readOnly={readOnly}
            hasError={!!errorMessage}
            errorMessage={errorMessage}
            onChange={(e) =>
              onNationalIdChange?.(formatNationalId(e.target.value))
            }
          />
          {loading && (
            <Box paddingTop={1}>
              <LoadingDots />
            </Box>
          )}
        </Column>
        <Column span={['1/1', '1/1', '5/10']}>
          <Input
            name={`${fieldId}-registration-participant-${index}-name`}
            label={formatMessage(m.namePerson)}
            backgroundColor="blue"
            value={name}
            readOnly
          />
        </Column>
      </Row>
    </Box>
  )
}

const formatNationalId = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 10)
  return digits.length > 6 ? `${digits.slice(0, 6)}-${digits.slice(6)}` : digits
}

const slotLabel = (
  slot: SlotOption,
  formatDate: (value: Date, options: Intl.DateTimeFormatOptions) => string,
) => {
  const dates = [slot.startDate, slot.endDate]
    .flatMap((value) =>
      value
        ? [
            formatDate(new Date(value), {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }),
          ]
        : [],
    )
    .join(' – ')
  return [slot.location, dates].filter(Boolean).join(', ')
}

const isConflict = (error: unknown) =>
  error instanceof ApolloError &&
  error.graphQLErrors.some(
    (graphQLError) =>
      (graphQLError.extensions?.problem as { status?: number } | undefined)
        ?.status === 409,
  )
