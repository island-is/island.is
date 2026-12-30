import { FormSystemField } from '@island.is/api/schema'
import { Box, InputError, Stack, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Dispatch, useEffect } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { useIntl } from 'react-intl'
import { Action } from '../../../lib'
import { m } from '../../../lib/messages'
import { getCheckboxGroupValues } from '../../../lib/getCheckboxGroupValues'
import {
  getInformationTextLabel,
  renderInformationText,
} from '../../../lib/renderInformationText'
import {
  hasCheckboxSelectionError,
  hasRequiredCheckboxes,
} from '../../../lib/hasFieldValueError'
import { FieldTooltip } from '../FieldTooltip'
import { CheckboxInput as Checkbox } from './CheckboxInput'
import * as styles from './Checkbox.css'

interface Props {
  item: FormSystemField
  dispatch?: Dispatch<Action>
}

export const CheckboxGroup = ({ item, dispatch }: Props) => {
  const { control, setValue, trigger } = useFormContext()
  const { formatMessage } = useIntl()
  const { lang } = useLocale()
  const fieldName = `${item.id}.checkboxGroup`
  const headingId = `${fieldName}-heading`
  const errorId = `${fieldName}-error`
  const options = (item.list ?? []).filter((option) => option != null)
  const hasRequiredOptions = hasRequiredCheckboxes(item)
  const values = getCheckboxGroupValues(item)
  const heading = item.name?.[lang]?.trim()

  useEffect(() => {
    const values = getCheckboxGroupValues(item)
    if (
      values.some(
        (_, index) => item.values?.[index]?.json?.checkboxValue == null,
      )
    ) {
      dispatch?.({
        type: 'SET_FIELD_VALUES',
        payload: { id: item.id, values },
      })
    }
  }, [dispatch, item])

  return (
    <Controller
      name={fieldName}
      control={control}
      defaultValue={values.map((value) => value.json?.checkboxValue ?? false)}
      rules={{
        validate: (selected: boolean[]) =>
          (!item.isRequired && !hasRequiredOptions) ||
          !hasCheckboxSelectionError(item, (index) => selected[index]) ||
          formatMessage(
            hasRequiredOptions
              ? m.checkboxRequiredOptions
              : m.checkboxRequireAtLeastOne,
          ),
      }}
      render={({ field, fieldState }) => (
        <div
          role="group"
          aria-labelledby={
            heading
              ? headingId
              : item.informationText?.[lang]?.trim()
              ? `${item.id}-information`
              : undefined
          }
          aria-describedby={fieldState.error ? errorId : undefined}
        >
          <Stack space={1}>
            {heading && (
              <Text as="h4" variant="h4" id={headingId}>
                {renderInformationText(heading)}
                {item.isRequired && !hasRequiredOptions && (
                  <Text as="span" color="red600">
                    {'\u00a0*'}
                  </Text>
                )}
              </Text>
            )}
            {options.map((option, index) => {
              const checked = field.value[index] ?? false
              const label = option.label?.[lang] ?? ''
              const subLabel = option.subLabel?.[lang]?.trim()
              return (
                <Box
                  key={option.id}
                  display="flex"
                  alignItems="center"
                  columnGap={2}
                  borderWidth={
                    item.fieldSettings?.isLarge ? 'standard' : undefined
                  }
                  borderColor={
                    item.fieldSettings?.isLarge ? 'blue200' : undefined
                  }
                  borderRadius={
                    item.fieldSettings?.isLarge ? 'large' : undefined
                  }
                  paddingX={item.fieldSettings?.isLarge ? [2, 3] : undefined}
                  paddingY={item.fieldSettings?.isLarge ? 3 : undefined}
                >
                  <Box className={styles.control}>
                    <Checkbox
                      id={`${fieldName}-${option.id}`}
                      name={fieldName}
                      ariaLabel={[
                        getInformationTextLabel(label),
                        subLabel && getInformationTextLabel(subLabel),
                        option.isRequired && formatMessage(m.required),
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      checked={checked}
                      hasError={Boolean(
                        fieldState.error &&
                          (!hasRequiredOptions ||
                            (option.isRequired && !checked)),
                      )}
                      errorId={errorId}
                      onChange={(event) => {
                        const checked = event.target.checked
                        const value = values.map((_, valueIndex) =>
                          valueIndex === index
                            ? checked
                            : field.value[valueIndex] ?? false,
                        )
                        if (hasRequiredOptions) {
                          setValue(fieldName, value, {
                            shouldDirty: true,
                            shouldValidate: Boolean(fieldState.error),
                          })
                        } else {
                          field.onChange(value)
                          trigger(fieldName)
                        }
                        dispatch?.({
                          type: 'SET_CHECKBOX_VALUE',
                          payload: {
                            id: item.id,
                            value: checked,
                            valueIndex: index,
                          },
                        })
                      }}
                    />
                  </Box>
                  <Box flexGrow={1}>
                    <Text fontWeight={checked ? 'semiBold' : 'regular'}>
                      {renderInformationText(label)}
                      {option.isRequired && (
                        <Text as="span" color="red600">
                          {'\u00a0*'}
                        </Text>
                      )}
                    </Text>
                    {subLabel && (
                      <Text variant="small" marginTop="smallGutter">
                        {renderInformationText(subLabel)}
                      </Text>
                    )}
                  </Box>
                  <FieldTooltip text={option.tooltip?.[lang]} />
                </Box>
              )
            })}
            {fieldState.error && (
              <InputError
                id={errorId}
                errorMessage={fieldState.error.message}
              />
            )}
          </Stack>
        </div>
      )}
    />
  )
}
