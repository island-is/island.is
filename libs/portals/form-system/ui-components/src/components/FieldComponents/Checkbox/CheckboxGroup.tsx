import { FormSystemField } from '@island.is/api/schema'
import { Box, InputError, Stack, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Dispatch, useEffect, useState } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { useIntl } from 'react-intl'
import { Action } from '../../../lib'
import { m } from '../../../lib/messages'
import { getCheckboxGroupValues } from '../../../lib/getCheckboxGroupValues'
import { hasCheckboxSelectionError } from '../../../lib/hasFieldValueError'
import { FieldTooltip } from '../FieldTooltip'
import { CheckboxInput as Checkbox } from './CheckboxInput'
import * as styles from './Checkbox.css'

interface Props {
  item: FormSystemField
  dispatch?: Dispatch<Action>
}

export const CheckboxGroup = ({ item, dispatch }: Props) => {
  const { control, trigger, setValue, clearErrors } = useFormContext()
  const [uncheckedOptions, setUncheckedOptions] = useState<Set<string>>(
    () => new Set(),
  )
  const { formatMessage } = useIntl()
  const { lang } = useLocale()
  const fieldName = `${item.id}.checkboxGroup`
  const headingId = `${fieldName}-heading`
  const errorId = `${fieldName}-error`
  const options = (item.list ?? []).filter((option) => option != null)
  const values = getCheckboxGroupValues(item)
  const requireAll = item.fieldSettings?.requireAllCheckboxes ?? false
  const heading = item.name?.[lang]?.trim()
  const useGroupError = !requireAll || options.length === 0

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
          !item.isRequired ||
          !hasCheckboxSelectionError(selected, requireAll) ||
          formatMessage(requireAll ? m.required : m.checkboxRequireAtLeastOne),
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
          aria-describedby={
            fieldState.error && useGroupError ? errorId : undefined
          }
        >
          <Stack space={1}>
            {heading && (
              <Text as="h4" variant="h4" id={headingId}>
                {heading}
                {item.isRequired && !requireAll && (
                  <Text as="span" color="red600">
                    {'\u00a0*'}
                  </Text>
                )}
              </Text>
            )}
            {options.map((option, index) => {
              const checked = field.value[index] ?? false
              const subLabel = option.subLabel?.[lang]?.trim()
              const hasOptionError = Boolean(
                requireAll
                  ? item.isRequired &&
                      !checked &&
                      (fieldState.error || uncheckedOptions.has(option.id))
                  : fieldState.error,
              )
              const optionErrorId = `${fieldName}-${option.id}-error`
              return (
                <Box key={option.id}>
                  <Box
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
                        ariaLabel={[option.label?.[lang], subLabel]
                          .filter(Boolean)
                          .join(' ')}
                        checked={checked}
                        hasError={hasOptionError}
                        errorId={requireAll ? optionErrorId : errorId}
                        onChange={(event) => {
                          const checked = event.target.checked
                          const value = values.map((_, valueIndex) =>
                            valueIndex === index
                              ? checked
                              : field.value[valueIndex] ?? false,
                          )
                          if (requireAll) {
                            setUncheckedOptions((previous) => {
                              const next = new Set(previous)
                              if (checked) next.delete(option.id)
                              else next.add(option.id)
                              return next
                            })
                            setValue(fieldName, value, { shouldDirty: true })
                            if (!hasCheckboxSelectionError(value, true)) {
                              clearErrors(fieldName)
                            }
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
                        {option.label?.[lang]}
                        {item.isRequired && requireAll && (
                          <Text as="span" color="red600">
                            {'\u00a0*'}
                          </Text>
                        )}
                      </Text>
                      {subLabel && (
                        <Text variant="small" marginTop="smallGutter">
                          {subLabel}
                        </Text>
                      )}
                    </Box>
                    <FieldTooltip text={option.tooltip?.[lang]} />
                  </Box>
                  {hasOptionError && requireAll && (
                    <Box marginTop={1} aria-live="assertive">
                      <InputError
                        id={optionErrorId}
                        errorMessage={formatMessage(m.required)}
                      />
                    </Box>
                  )}
                </Box>
              )
            })}
            {fieldState.error && useGroupError && (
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
