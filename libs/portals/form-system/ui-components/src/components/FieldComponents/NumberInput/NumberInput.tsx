import { FormSystemField } from '@island.is/api/schema'
import { formatFormNumber } from '@island.is/form-system/shared'
import { Box, Input } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Dispatch, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { Action } from '../../../lib'
import { getValue } from '../../../lib/getValue'
import { m } from '../../../lib/messages'

interface Props {
  item: FormSystemField
  dispatch?: Dispatch<Action>
  valueIndex?: number
}

const decimalInputPattern =
  /^[+-]?(?:(?:\d+[.,]?\d*|[.,]\d+)(?:[eE][+-]?\d*)?|[.,]?)$/

export const NumberInput = ({ item, dispatch, valueIndex = 0 }: Props) => {
  const { fieldSettings } = item
  const { control, trigger, getFieldState } = useFormContext()
  const { lang, formatMessage } = useLocale()
  const { minLength, maxLength } = fieldSettings || {}
  const [decimalDraft, setDecimalDraft] = useState<{
    fieldName: string
    raw: string
    value: number | ''
  }>()
  const pendingSelection = useRef<{
    input: HTMLInputElement | HTMLTextAreaElement
    start: number
    end: number
    direction: HTMLInputElement['selectionDirection']
  } | null>(null)

  const defaultNumberValue: number | '' = (() => {
    const v = getValue(item, 'number', valueIndex)
    if (v === null || v === undefined || v === '') return ''
    const n = typeof v === 'number' ? v : Number(v)
    return Number.isFinite(n) ? n : ''
  })()

  const isDecimal = fieldSettings?.isDecimal ?? false
  const decimalSeparator = isDecimal
    ? new Intl.NumberFormat(lang)
        .formatToParts(1.1)
        .find(({ type }) => type === 'decimal')?.value
    : undefined
  const minValue = fieldSettings?.minValue ?? Number.MIN_SAFE_INTEGER
  const maxValue = fieldSettings?.maxValue ?? Number.MAX_SAFE_INTEGER
  const fieldName = `${item.id}.${valueIndex}`

  useLayoutEffect(() => {
    const selection = pendingSelection.current
    pendingSelection.current = null
    if (
      selection &&
      selection.input === selection.input.ownerDocument.activeElement
    ) {
      selection.input.setSelectionRange(
        selection.start,
        selection.end,
        selection.direction ?? undefined,
      )
    }
  }, [decimalDraft])

  useEffect(() => {
    const { isDirty, isTouched } = getFieldState(fieldName)
    if (isDirty || isTouched) {
      void trigger(fieldName)
    }
  }, [
    fieldName,
    minLength,
    maxLength,
    minValue,
    maxValue,
    getFieldState,
    trigger,
  ])

  return (
    <Box>
      <Controller
        key={`${item.id}-${valueIndex}`}
        name={`${item.id}.${valueIndex}`}
        control={control}
        defaultValue={defaultNumberValue}
        rules={{
          required: {
            value: item.isRequired ?? false,
            message: formatMessage(m.required),
          },
          min: {
            value: minValue,
            message: formatMessage(m.minValue, { minValue: minValue }),
          },
          max: {
            value: maxValue,
            message: formatMessage(m.maxValue, { maxValue: maxValue }),
          },
          validate: (value) => {
            if (value === '' || value === null || value === undefined) {
              return true
            }
            const digitCount = formatFormNumber(Number(value), 'en-US', {
              useGrouping: false,
            }).replace(/\D/g, '').length

            if (
              minLength != null &&
              minLength === maxLength &&
              digitCount !== minLength
            ) {
              return formatMessage(m.exactNumberLength, { length: minLength })
            }
            if (minLength != null && digitCount < minLength) {
              return formatMessage(m.minNumberLength, { minLength })
            }
            if (maxLength != null && digitCount > maxLength) {
              return formatMessage(m.maxNumberLength, { maxLength })
            }
            return true
          },
        }}
        render={({ field, fieldState }) => (
          <Input
            label={item?.name?.[lang] ?? ''}
            name={field.name}
            type={isDecimal ? 'text' : 'number'}
            inputMode={isDecimal ? 'decimal' : undefined}
            max={isDecimal ? undefined : maxValue}
            min={isDecimal ? undefined : minValue}
            required={item.isRequired ?? false}
            tooltip={item.tooltip?.[lang]?.trim() || undefined}
            backgroundColor="blue"
            value={
              isDecimal &&
              decimalDraft?.fieldName === field.name &&
              decimalDraft.value === field.value
                ? decimalDraft.raw.replace(
                    /[.,]/,
                    (separator) => decimalSeparator ?? separator,
                  )
                : isDecimal && typeof field.value === 'number'
                ? formatFormNumber(field.value, lang, { useGrouping: false })
                : field.value ?? ''
            }
            onChange={(e) => {
              const raw = e.target.value
              if (
                maxLength != null &&
                raw.replace(/\D/g, '').length > maxLength
              ) {
                return
              }
              if (isDecimal && !decimalInputPattern.test(raw)) {
                return
              }
              const parsed = isDecimal
                ? Number(raw.replace(',', '.'))
                : parseInt(raw, 10)

              const nextValue =
                raw === '' || !Number.isFinite(parsed) ? '' : parsed

              if (isDecimal) {
                const input = e.target
                const {
                  selectionStart,
                  selectionEnd,
                  selectionDirection,
                } = input
                const separatorIndex = raw.search(/[.,]/)
                if (
                  decimalSeparator &&
                  separatorIndex !== -1 &&
                  raw[separatorIndex] !== decimalSeparator &&
                  selectionStart !== null &&
                  selectionEnd !== null
                ) {
                  const adjust = (position: number) =>
                    position > separatorIndex
                      ? position + decimalSeparator.length - 1
                      : position
                  pendingSelection.current = {
                    input,
                    start: adjust(selectionStart),
                    end: adjust(selectionEnd),
                    direction: selectionDirection,
                  }
                }
                // Preserve intermediate edits while the form stores a number.
                setDecimalDraft({
                  fieldName: field.name,
                  raw,
                  value: nextValue,
                })
              }
              field.onChange(nextValue)

              if (dispatch) {
                dispatch({
                  type: 'SET_NUMBER',
                  payload: {
                    id: item.id,
                    value: nextValue === '' ? null : nextValue,
                    valueIndex,
                  },
                })
              }
              if (nextValue !== '') trigger(field.name)
            }}
            onBlur={(e) => {
              if (isDecimal && field.value === '') {
                setDecimalDraft(undefined)
              }
              if (e.target.value === null || e.target.value === '') {
                field.onChange('')
              }

              field.onBlur()
              void trigger(field.name)
            }}
            errorMessage={fieldState.error?.message}
          />
        )}
      />
    </Box>
  )
}
