import { FormSystemField } from '@island.is/api/schema'
import { getApplicationValueDisplayMetadata } from '@island.is/form-system/shared'
import { Box, InputError, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Dispatch } from 'react'
import { Controller, useFormContext, useFormState } from 'react-hook-form'
import { Action } from '../../../lib'
import { getValue } from '../../../lib/getValue'
import {
  hasRequiredCheckboxes,
  isCheckboxList,
  isFieldRequired,
} from '../../../lib/hasFieldValueError'
import { m } from '../../../lib/messages'
import {
  getInformationTextLabel,
  renderInformationText,
} from '../../../lib/renderInformationText'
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
    !isFieldRequired(item) ||
    !isCheckboxList(item) ||
    item.fieldSettings?.isCheckboxGroup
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
  const { control, trigger, getValues, getFieldState, setValue } =
    useFormContext()
  const { formatMessage } = useIntl()
  const { fieldSettings } = item
  const { isLarge, subLabel } = fieldSettings ?? {}
  const { lang } = useLocale()
  const tooltipText = item.tooltip?.[lang]?.trim()
  const tooltip = tooltipText ? <FieldTooltip text={tooltipText} /> : undefined
  const label = item.name?.[lang] ?? ''
  const subLabelText = subLabel?.[lang]?.trim()
  const metadata = item.values?.[valueIndex]?.displayMetadata
  const providerLabel = getApplicationValueDisplayMetadata(
    item.fieldType,
    metadata,
  )
  const providerSubLabel = metadata?.subLabel?.[lang]?.trim()
  const isList = isCheckboxList(item)
  const hasRequiredOptions = hasRequiredCheckboxes(item)
  const isIndividuallyRequired = Boolean(
    isList
      ? item.values?.[valueIndex]?.displayMetadata?.isRequired
      : item.isRequired,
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
          message: formatMessage(
            isList ? m.checkboxRequiredOptions : m.required,
          ),
        },
        validate: (checked: boolean) =>
          !item.isRequired ||
          !isList ||
          hasRequiredOptions ||
          item.values?.some(
            (value, index) =>
              value != null &&
              (index === valueIndex
                ? checked
                : (getValues(`${item.id}.${index}`) ??
                    value.json?.checkboxValue) === true),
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
                ariaLabel={[
                  providerLabel ? label : getInformationTextLabel(label),
                  subLabelText &&
                    (providerSubLabel
                      ? subLabelText
                      : getInformationTextLabel(subLabelText)),
                  isList && isIndividuallyRequired && formatMessage(m.required),
                ]
                  .filter(Boolean)
                  .join(' ')}
                checked={field.value ?? false}
                onChange={(e) => {
                  if (hasRequiredOptions) {
                    setValue(field.name, e.target.checked, {
                      shouldDirty: true,
                      shouldValidate: getFieldState(item.id).invalid,
                    })
                  } else {
                    field.onChange(e.target.checked)
                    trigger(item.id)
                  }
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
                }}
                hasError={!!fieldState.error}
                errorId={isList ? `${item.id}-checkbox-list-error` : undefined}
              />
            </Box>
            <Box marginLeft={2} flexGrow={1}>
              <Text fontWeight={field.value ? 'semiBold' : 'regular'}>
                {providerLabel ? label : renderInformationText(label)}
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
                  {providerSubLabel
                    ? subLabelText
                    : renderInformationText(subLabelText)}
                </Text>
              )}
            </Box>
            {tooltip}
          </Box>
          {fieldState.error && !isList && (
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
