import { useId } from 'react'
import { Controller, useForm } from 'react-hook-form'

import {
  LawAndOrderAppealDecision,
  LawAndOrderGroup,
  LawAndOrderItemType,
} from '@island.is/api/schema'
import { Box, Button, RadioButton, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'

import { messages } from '../../lib/messages'
import { SubmitHandler } from '../../utils/types'
import { RenderItem } from './RenderItem'

type RadioFormValues = {
  [key: string]: string
  itemIndex: string
}

interface Props {
  group: LawAndOrderGroup
  onFormSubmit?: SubmitHandler
  appealDecision?: LawAndOrderAppealDecision
  loading?: boolean
  popUp?: boolean
}

export const AppealForm = ({
  group,
  onFormSubmit,
  appealDecision,
  loading,
  popUp = false,
}: Props) => {
  const { formatMessage } = useLocale()
  const titleId = useId()
  // Use group.label or group.id as the field name
  const radioFieldName = group.label ?? 'radio-button-group'
  const firstOptionIndex = group.items?.findIndex(
    (item) => item.type === LawAndOrderItemType.RadioButton,
  )

  // Set default value: use POSTPONE if appealDecision is NO_ANSWER, otherwise use existing appealDecision
  const getDefaultValue = () => {
    if (appealDecision === LawAndOrderAppealDecision.NO_ANSWER) {
      return LawAndOrderAppealDecision.POSTPONE
    }
    return appealDecision || ''
  }

  const { control, handleSubmit, formState } = useForm<RadioFormValues>({
    defaultValues: {
      [radioFieldName]: getDefaultValue(),
    },
  })

  const onSubmit = async (data: RadioFormValues) => {
    await onFormSubmit?.(data)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {group.label &&
        (popUp ? (
          <Text id={titleId} as="h2" variant="h3" marginBottom={1}>
            {group.label}
          </Text>
        ) : (
          <Text
            id={titleId}
            as="h2"
            variant="eyebrow"
            color="purple400"
            marginBottom={4}
          >
            {group.label}
          </Text>
        ))}

      <Controller
        name={radioFieldName}
        control={control}
        render={({ field }) => (
          <Box
            role="radiogroup"
            aria-labelledby={group.label ? titleId : undefined}
          >
            {group.items?.map((item, i) => {
              if (item.type !== LawAndOrderItemType.RadioButton) {
                return <RenderItem key={i} item={item} />
              }
              if (!item.value) {
                // eslint-disable-next-line react/jsx-no-useless-fragment
                return <></>
              }
              return (
                <Box
                  key={i}
                  marginTop={i === firstOptionIndex ? (popUp ? 4 : 3) : 0}
                  marginBottom={3}
                >
                  <RadioButton
                    id={`${titleId}-${item.value}`}
                    name={radioFieldName}
                    label={item.label ?? ''}
                    value={item.value}
                    checked={field.value === item.value}
                    disabled={loading}
                    onChange={field.onChange}
                  />
                </Box>
              )
            })}
          </Box>
        )}
      />
      <Box marginTop={popUp ? 6 : 4} marginBottom={3}>
        <Button
          size="small"
          type="submit"
          disabled={
            formState.isSubmitting || !!formState.errors[radioFieldName]
          }
          loading={loading}
        >
          {formatMessage(messages.confirm)}
        </Button>
      </Box>
    </form>
  )
}
