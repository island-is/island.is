import { FormSystemField } from '@island.is/api/schema'
import { Box, InputError, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Dispatch } from 'react'
import { Controller, useFormContext, useFormState } from 'react-hook-form'
import { Action } from '../../../lib'
import { getValue } from '../../../lib/getValue'
import {
  hasCheckboxSelectionError,
  isCheckboxList,
} from '../../../lib/hasFieldValueError'
import { m } from '../../../lib/messages'
import { useIntl } from 'react-intl'
import { FieldTooltip } from '../FieldTooltip'
import { CheckboxGroup } from './CheckboxGroup'
import { CheckboxInput as CheckboxField } from './CheckboxInput'
import * as styles from './Checkbox.css'

interface Props {
  item: FormSystemField
  valueIndex?: number
  dispatch?: Dispatch<Action>
}

export const Checkbox = ({ item, valueIndex = 0, dispatch }: Props) =>
  item.fieldSettings?.isCheckboxGroup ? (
    <CheckboxGroup key={item.id} item={item} dispatch={dispatch} />
  ) : (
    <SingleCheckbox item={item} valueIndex={valueIndex} dispatch={dispatch} />
  )

export const CheckboxListError = ({ item }: Pick<Props, 'item'>) => {
  const { control, getFieldState } = useFormContext()
  const formState = useFormState({ control, name: item.id })
  if (
    !item.isRequired ||
    !isCheckboxList(item) ||
    item.fieldSettings?.isCheckboxGroup ||
    item.fieldSettings?.requireAllCheckboxes
  ) {
    return null
  }
  const error = Array.from(
    { length: Math.max(item.values?.length ?? 0, 1) },
    (_, index) => getFieldState(`${item.id}.${index}`, formState).error,
  ).find((error) => error?.message)
  if (!error?.message) return null

  return (
    <Box marginTop={1} aria-live="assertive">
      <InputError
        id={`${item.id}-checkbox-list-error`}
        errorMessage={error.message}
      />
    </Box>
  )
}

const SingleCheckbox = ({ item, valueIndex = 0, dispatch }: Props) => {
  const { control, trigger, getValues } = useFormContext()
  const { formatMessage } = useIntl()
  const { fieldSettings } = item
  const { isLarge, subLabel } = fieldSettings ?? {}
  const { lang } = useLocale()
  const tooltipText = item.tooltip?.[lang]?.trim()
  const tooltip = tooltipText ? <FieldTooltip text={tooltipText} /> : undefined
  const subLabelText = subLabel?.[lang]?.trim()
  const isList = isCheckboxList(item)
  const requireAll = fieldSettings?.requireAllCheckboxes ?? false
  const isIndividuallyRequired = Boolean(
    item.isRequired && (!isList || requireAll),
  )

  return (
    <Controller
      key={`${item.id}-${valueIndex}`}
      name={`${item.id}.${valueIndex}`}
      control={control}
      defaultValue={getValue(item, 'checkboxValue', valueIndex) ?? false}
      rules={{
        required: {
          value: isIndividuallyRequired,
          message: formatMessage(m.required),
        },
        validate: (checked: boolean) =>
          !item.isRequired ||
          !isList ||
          requireAll ||
          !hasCheckboxSelectionError(
            (item.values ?? []).flatMap((value, index) =>
              value == null
                ? []
                : [
                    index === valueIndex
                      ? checked === true
                      : (getValues(`${item.id}.${index}`) ??
                          value.json?.checkboxValue) === true,
                  ],
            ),
          ) ||
          formatMessage(m.checkboxRequireAtLeastOne),
      }}
      render={({ field, fieldState }) => (
        <>
          <Box
            display="flex"
            alignItems="center"
            borderWidth={isLarge ? 'standard' : undefined}
            borderColor={isLarge ? 'blue200' : undefined}
            borderRadius={isLarge ? 'large' : undefined}
            paddingX={isLarge ? [2, 3] : undefined}
            paddingY={isLarge ? 3 : undefined}
          >
            <Box className={styles.control}>
              <CheckboxField
                name={field.name}
                ariaLabel={[item.name?.[lang], subLabelText]
                  .filter(Boolean)
                  .join(' ')}
                checked={field.value ?? false}
                onChange={(e) => {
                  field.onChange(e.target.checked)
                  if (dispatch) {
                    dispatch({
                      type: 'SET_CHECKBOX_VALUE',
                      payload: {
                        id: item.id,
                        value: e.target.checked,
                        valueIndex,
                      },
                    })
                  }
                  trigger(isList && requireAll ? field.name : item.id)
                }}
                hasError={!!fieldState.error}
                errorId={
                  isList && !requireAll
                    ? `${item.id}-checkbox-list-error`
                    : undefined
                }
              />
            </Box>
            <Box marginLeft={2} flexGrow={1}>
              <Text fontWeight={field.value ? 'semiBold' : 'regular'}>
                {item.name?.[lang] ?? ''}
                {isIndividuallyRequired && (
                  <Text as="span" fontWeight="regular" color="red600">
                    {' '}
                    *
                  </Text>
                )}
              </Text>
              {subLabelText && (
                <Text
                  marginTop="smallGutter"
                  variant="small"
                  fontWeight="regular"
                >
                  {subLabelText}
                </Text>
              )}
            </Box>
            {tooltip}
          </Box>
          {fieldState.error && (!isList || requireAll) && (
            <Box marginTop={1} aria-live="assertive">
              <InputError
                id={`${field.name}-error`}
                errorMessage={fieldState.error.message}
              />
            </Box>
          )}
        </>
      )}
    />
  )
}
