import { FormSystemField, FormSystemListItem } from '@island.is/api/schema'
import { Box, InputError, RadioButton, Text } from '@island.is/island-ui/core'
import { helperStyles } from '@island.is/island-ui/theme'
import { useLocale } from '@island.is/localization'
import { Dispatch, useEffect, useMemo, useRef } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { Action, ApplicationState } from '../../../lib'
import { getValue } from '../../../lib/getValue'
import { getPopulationList } from '../../../lib/getPopulationList'
import { m } from '../../../lib/messages'
import { FieldTooltip } from '../FieldTooltip'
import * as styles from './Radio.css'

interface Props {
  item: FormSystemField
  dispatch?: Dispatch<Action>
  hasError?: boolean
  valueIndex?: number
  state?: Pick<ApplicationState, 'populatedOptions' | 'currentScreen'>
}

export const Radio = ({
  item,
  dispatch,
  hasError,
  valueIndex = 0,
  state,
}: Props) => {
  const { formatMessage, lang } = useLocale()
  const { control, trigger, setValue } = useFormContext()
  const populatedOptions = state?.populatedOptions?.[item.id]
  const populationActive =
    item.fieldSettings?.shouldPopulate &&
    !(state?.currentScreen?.data?.isMulti && item.isPartOfMultiset)
  const initializedPopulationOptions =
    useRef<typeof populatedOptions>(undefined)

  const radioButtons = useMemo(
    () =>
      populatedOptions
        ? getPopulationList(populatedOptions)
        : (item.list ?? []).filter(
            (option): option is FormSystemListItem => option != null,
          ),
    [item.list, populatedOptions],
  )

  const selected = radioButtons.find((listItem) => listItem.isSelected === true)

  const fieldName = `${item.id}.${valueIndex}`

  useEffect(() => {
    if (populationActive || populatedOptions || !dispatch || !selected) return

    const existing = getValue(item, 'label', valueIndex)
    if (existing) return

    dispatch({
      type: 'SET_LIST_VALUE',
      payload: {
        id: item.id,
        value: { label: selected.label, value: selected.value },
        valueIndex,
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!populatedOptions) {
      initializedPopulationOptions.current = undefined
      return
    }
    if (initializedPopulationOptions.current === populatedOptions) {
      return
    }
    initializedPopulationOptions.current = populatedOptions
    const savedValue = getValue(item, 'value', valueIndex)
    const defaultOption = savedValue ? undefined : selected
    setValue(fieldName, savedValue || defaultOption?.value || '', {
      shouldValidate: Boolean(savedValue || defaultOption),
    })
    if (defaultOption) {
      dispatch?.({
        type: 'SET_LIST_VALUE',
        payload: {
          id: item.id,
          value: { label: defaultOption.label, value: defaultOption.value },
          valueIndex,
        },
      })
    }
  }, [
    populatedOptions,
    item,
    valueIndex,
    selected,
    setValue,
    fieldName,
    dispatch,
  ])

  const selectedLabel = selected?.label?.[lang] ?? ''

  return (
    <Controller
      key={`${item.id}-${valueIndex}`}
      name={fieldName}
      control={control}
      defaultValue={
        populatedOptions
          ? getValue(item, 'value', valueIndex) || selected?.value || ''
          : getValue(item, 'label', valueIndex)?.[lang] ??
            (populationActive ? '' : selectedLabel)
      }
      rules={{
        required: {
          value: item.isRequired ?? false,
          message: formatMessage(m.required),
        },
        validate: (value: string) =>
          !populatedOptions ||
          !value ||
          radioButtons.some((option) => option.value === value) ||
          formatMessage(m.basicErrorMessage),
      }}
      render={({ field, fieldState }) => (
        <>
          <Text variant="h4">
            {item?.name?.[lang]}
            {item?.isRequired && (
              <Text variant="h4" as="span" fontWeight="medium" color="red600">
                {'\u00a0*'}
              </Text>
            )}
          </Text>

          {(hasError || fieldState.error) && (
            <InputError
              errorMessage={
                fieldState.error?.message ?? formatMessage(m.basicErrorMessage)
              }
            />
          )}

          <Box display="flex" flexDirection="row" flexWrap="wrap">
            {radioButtons.map((rb, index) => {
              const rbLabel =
                rb.label?.[lang] || (populatedOptions ? rb.value ?? '' : '')
              const rbValue = populatedOptions ? rb.value ?? '' : rbLabel

              return (
                <Box
                  className={
                    styles.option[
                      item.fieldSettings?.isSingleColumn ? 'single' : 'double'
                    ]
                  }
                  padding={1}
                  key={rb.id ?? `${item.id}-${valueIndex}-${index}`}
                >
                  <Box
                    display="flex"
                    alignItems="center"
                    background="blue100"
                    borderWidth="standard"
                    borderColor="blue200"
                    borderRadius="large"
                    paddingX={[2, 3]}
                    paddingY={3}
                  >
                    <Box className={styles.control}>
                      <RadioButton
                        name={field.name}
                        id={`${field.name}-${rb.id ?? index}`}
                        value={rbValue}
                        label={
                          <span className={helperStyles.srOnly}>{rbLabel}</span>
                        }
                        checked={field.value === rbValue}
                        onChange={() => {
                          field.onChange(rbValue)
                          trigger(field.name)

                          if (!dispatch) return
                          dispatch({
                            type: 'SET_LIST_VALUE',
                            payload: {
                              id: item.id,
                              value: { label: rb.label, value: rb.value },
                              valueIndex,
                            },
                          })
                        }}
                      />
                    </Box>
                    <Box marginLeft={2} flexGrow={1}>
                      <Text
                        fontWeight={
                          field.value === rbValue ? 'semiBold' : 'light'
                        }
                      >
                        {rbLabel}
                      </Text>
                    </Box>
                    <FieldTooltip
                      text={
                        rb.description?.is && rb.description?.[lang] !== ''
                          ? rb.description?.[lang]
                          : undefined
                      }
                    />
                  </Box>
                </Box>
              )
            })}
          </Box>
        </>
      )}
    />
  )
}
