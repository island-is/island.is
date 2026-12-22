import { useMutation } from '@apollo/client'
import {
  FormSystemRegistrationSlot,
  FormSystemField,
} from '@island.is/api/schema'
import {
  CREATE_REGISTRATION_SLOT,
  DELETE_REGISTRATION_SLOT,
  UPDATE_REGISTRATION_SLOT,
} from '@island.is/form-system/graphql'
import { m } from '@island.is/form-system/ui'
import {
  Box,
  Button,
  Checkbox,
  GridColumn as Column,
  DatePicker,
  Input,
  GridRow as Row,
  Stack,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { FocusEvent, useContext, useState } from 'react'
import { useIntl } from 'react-intl'
import { ControlContext } from '../../../../../../../context/ControlContext'

type RegistrationSlotValues = Pick<
  FormSystemRegistrationSlot,
  | 'instanceId'
  | 'startDate'
  | 'endDate'
  | 'location'
  | 'maxParticipants'
  | 'maxParticipantsPerRegistration'
  | 'allowWaitingList'
>

const toUpdateRegistrationSlotDto = (
  registrationSlot: RegistrationSlotValues,
) => ({
  instanceId: registrationSlot.instanceId ?? '',
  startDate: registrationSlot.startDate ?? null,
  endDate: registrationSlot.endDate ?? null,
  location: registrationSlot.location ?? '',
  maxParticipants: registrationSlot.maxParticipants ?? null,
  maxParticipantsPerRegistration:
    registrationSlot.maxParticipantsPerRegistration ?? 1,
  allowWaitingList: registrationSlot.allowWaitingList ?? false,
})

export const RegistrationSettings = () => {
  const {
    control,
    controlDispatch,
    setFocus,
    focus,
    updateActiveItem,
  } = useContext(ControlContext)
  const { isReadOnly } = control
  const currentItem = control.activeItem.data as FormSystemField
  const registrationSlots = (
    currentItem.registrationSlots ?? []
  ).filter((registrationSlot): registrationSlot is FormSystemRegistrationSlot =>
    Boolean(registrationSlot),
  )
  const { formatMessage } = useIntl()
  const [createRegistrationSlot, { loading: creating }] = useMutation(
    CREATE_REGISTRATION_SLOT,
  )

  const setRegistrationSlots = (
    newRegistrationSlots: FormSystemRegistrationSlot[],
  ) =>
    controlDispatch({
      type: 'SET_FIELD_REGISTRATION_SLOTS',
      payload: {
        fieldId: currentItem.id,
        registrationSlots: newRegistrationSlots,
      },
    })

  const addRegistrationSlot = async () => {
    const previous = registrationSlots[registrationSlots.length - 1]
    try {
      const { data } = await createRegistrationSlot({
        variables: {
          input: { createRegistrationSlotDto: { fieldId: currentItem.id } },
        },
      })
      const created: FormSystemRegistrationSlot =
        data.createFormSystemRegistrationSlot
      const newRegistrationSlot: FormSystemRegistrationSlot = previous
        ? {
            ...created,
            location: previous.location,
            maxParticipants: previous.maxParticipants,
            maxParticipantsPerRegistration:
              previous.maxParticipantsPerRegistration,
            allowWaitingList: previous.allowWaitingList,
          }
        : created
      setRegistrationSlots([...registrationSlots, newRegistrationSlot])
      return previous ? newRegistrationSlot : undefined
    } catch (e) {
      console.error('Error creating registration slot', e)
      toast.error('Ekki tókst að bæta við dagsetningu')
      return undefined
    }
  }

  return (
    <Stack space={3}>
      <Row>
        <Column span="5/10">
          <Input
            name="typeId"
            label="Auðkenni tegundar"
            backgroundColor="blue"
            disabled={isReadOnly}
            value={currentItem.fieldSettings?.typeId ?? ''}
            onChange={(e) =>
              controlDispatch({
                type: 'SET_ANY_FIELD_SETTING',
                payload: { property: 'typeId', value: e.target.value },
              })
            }
            onFocus={(e) => setFocus(e.target.value)}
            onBlur={(e) => e.target.value !== focus && updateActiveItem()}
          />
        </Column>
      </Row>
      <Text variant="h5">Dagsetningar</Text>
      {registrationSlots.map((registrationSlot, index) => (
        <RegistrationSlotItem
          key={registrationSlot.id}
          registrationSlot={registrationSlot}
          index={index}
          isReadOnly={isReadOnly}
          chooseDateText={formatMessage(m.chooseDate)}
          onChange={(updated) =>
            setRegistrationSlots(
              registrationSlots.map((e) => (e.id === updated.id ? updated : e)),
            )
          }
          onDelete={() =>
            setRegistrationSlots(
              registrationSlots.filter((e) => e.id !== registrationSlot.id),
            )
          }
        />
      ))}
      <Box>
        <AddRegistrationSlotButton
          disabled={isReadOnly || creating}
          addRegistrationSlot={addRegistrationSlot}
        />
      </Box>
    </Stack>
  )
}

const AddRegistrationSlotButton = ({
  disabled,
  addRegistrationSlot,
}: {
  disabled: boolean
  addRegistrationSlot: () => Promise<FormSystemRegistrationSlot | undefined>
}) => {
  const { queueItemSave } = useContext(ControlContext)
  const [updateRegistrationSlot] = useMutation(UPDATE_REGISTRATION_SLOT)

  const onClick = async () => {
    const copied = await addRegistrationSlot()
    if (!copied) return
    // Persist the values copied from the previous date to the new registrationSlot.
    await queueItemSave(copied.id, async () => {
      try {
        await updateRegistrationSlot({
          variables: {
            input: {
              id: copied.id,
              updateRegistrationSlotDto: toUpdateRegistrationSlotDto(copied),
            },
          },
        })
      } catch (e) {
        console.error('Error updating registration slot', e)
        toast.error('Ekki tókst að vista dagsetningu')
      }
    })
  }

  return (
    <Button
      variant="ghost"
      icon="add"
      size="small"
      disabled={disabled}
      onClick={onClick}
    >
      Bæta við dagsetningu
    </Button>
  )
}

interface RegistrationSlotItemProps {
  registrationSlot: FormSystemRegistrationSlot
  index: number
  isReadOnly: boolean
  chooseDateText: string
  onChange: (registrationSlot: FormSystemRegistrationSlot) => void
  onDelete: () => void
}

const RegistrationSlotItem = ({
  registrationSlot,
  index,
  isReadOnly,
  chooseDateText,
  onChange,
  onDelete,
}: RegistrationSlotItemProps) => {
  const { queueItemSave, focus, setFocus } = useContext(ControlContext)
  const [updateRegistrationSlot] = useMutation(UPDATE_REGISTRATION_SLOT)
  const [deleteRegistrationSlot] = useMutation(DELETE_REGISTRATION_SLOT)

  const save = (values: FormSystemRegistrationSlot) =>
    queueItemSave(registrationSlot.id, async () => {
      try {
        await updateRegistrationSlot({
          variables: {
            input: {
              id: registrationSlot.id,
              updateRegistrationSlotDto: toUpdateRegistrationSlotDto(values),
            },
          },
        })
      } catch (e) {
        console.error('Error updating registration slot', e)
        toast.error('Ekki tókst að vista dagsetningu')
      }
    })

  const changeAndSave = (values: Partial<RegistrationSlotValues>) => {
    const updated = { ...registrationSlot, ...values }
    onChange(updated)
    return save(updated)
  }

  const [perRegistrationDraft, setPerRegistrationDraft] = useState<string>()

  const textInputProps = {
    backgroundColor: 'blue' as const,
    disabled: isReadOnly,
    onFocus: (e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFocus(e.target.value),
    onBlur: (e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.target.value !== focus) save(registrationSlot)
    },
  }

  const remove = async () => {
    try {
      await deleteRegistrationSlot({
        variables: { input: { id: registrationSlot.id } },
      })
      onDelete()
    } catch (e) {
      console.error('Error deleting registration slot', e)
      toast.error('Ekki tókst að eyða dagsetningu')
    }
  }

  return (
    <Box
      border="standard"
      borderRadius="large"
      padding={3}
      data-testid={`registration-slot-${index}`}
    >
      <Stack space={2}>
        <Row>
          <Column span="5/10">
            <Input
              name={`instanceId-${registrationSlot.id}`}
              label="Auðkenni viðburðar"
              value={registrationSlot.instanceId ?? ''}
              onChange={(e) =>
                onChange({ ...registrationSlot, instanceId: e.target.value })
              }
              {...textInputProps}
            />
          </Column>
          <Column span="5/10">
            <Input
              name={`location-${registrationSlot.id}`}
              label="Staðsetning"
              value={registrationSlot.location ?? ''}
              onChange={(e) =>
                onChange({ ...registrationSlot, location: e.target.value })
              }
              {...textInputProps}
            />
          </Column>
        </Row>
        <Row>
          <Column span="5/10">
            <DatePicker
              name={`startDate-${registrationSlot.id}`}
              label="Upphaf"
              placeholderText={chooseDateText}
              locale="is"
              backgroundColor="blue"
              showTimeInput
              disabled={isReadOnly}
              selected={
                registrationSlot.startDate
                  ? new Date(registrationSlot.startDate)
                  : null
              }
              handleChange={(date) =>
                changeAndSave({ startDate: date ? date.toISOString() : null })
              }
            />
          </Column>
          <Column span="5/10">
            <DatePicker
              name={`endDate-${registrationSlot.id}`}
              label="Lok"
              placeholderText={chooseDateText}
              locale="is"
              backgroundColor="blue"
              showTimeInput
              disabled={isReadOnly}
              minDate={
                registrationSlot.startDate
                  ? new Date(registrationSlot.startDate)
                  : undefined
              }
              selected={
                registrationSlot.endDate
                  ? new Date(registrationSlot.endDate)
                  : null
              }
              handleChange={(date) =>
                changeAndSave({ endDate: date ? date.toISOString() : null })
              }
            />
          </Column>
        </Row>
        <Row>
          <Column span="5/10">
            <Input
              name={`maxParticipants-${registrationSlot.id}`}
              label="Hámarksfjöldi þátttakenda"
              type="number"
              min={1}
              value={registrationSlot.maxParticipants ?? ''}
              onChange={(e) =>
                onChange({
                  ...registrationSlot,
                  maxParticipants:
                    e.target.value === ''
                      ? null
                      : Math.max(1, Math.floor(Number(e.target.value))),
                })
              }
              {...textInputProps}
            />
          </Column>
          <Column span="5/10">
            <Input
              name={`maxParticipantsPerRegistration-${registrationSlot.id}`}
              label="Hámarksfjöldi á hverja skráningu"
              type="number"
              min={1}
              value={
                perRegistrationDraft ??
                registrationSlot.maxParticipantsPerRegistration
              }
              onChange={(e) => {
                setPerRegistrationDraft(e.target.value)
                if (e.target.value !== '') {
                  onChange({
                    ...registrationSlot,
                    maxParticipantsPerRegistration: Math.max(
                      1,
                      Math.floor(Number(e.target.value)),
                    ),
                  })
                }
              }}
              {...textInputProps}
              onBlur={(e) => {
                setPerRegistrationDraft(undefined)
                // The column is required, so an emptied input falls back to 1.
                if (e.target.value === '') {
                  changeAndSave({ maxParticipantsPerRegistration: 1 })
                } else if (e.target.value !== focus) {
                  save(registrationSlot)
                }
              }}
            />
          </Column>
        </Row>
        <Row alignItems="center">
          <Column span="5/10">
            <Checkbox
              name={`allowWaitingList-${registrationSlot.id}`}
              label="Leyfa skráningu á biðlista"
              checked={registrationSlot.allowWaitingList ?? false}
              disabled={isReadOnly}
              onChange={(e) =>
                changeAndSave({ allowWaitingList: e.target.checked })
              }
            />
          </Column>
          <Column span="5/10">
            <Box display="flex" justifyContent="flexEnd">
              <Button
                variant="ghost"
                colorScheme="destructive"
                icon="trash"
                iconType="outline"
                size="small"
                disabled={isReadOnly}
                onClick={remove}
              >
                Eyða
              </Button>
            </Box>
          </Column>
        </Row>
      </Stack>
    </Box>
  )
}
