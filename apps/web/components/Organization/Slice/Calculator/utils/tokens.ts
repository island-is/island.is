import type { Locale } from '@island.is/shared/types'
import type { CalculatorConfig } from '@island.is/tax-calculators'
import {
  isOutputValueField,
  replaceCalculatorTokens,
} from '@island.is/tax-calculators'
import {
  TaxCalculatorInputFieldSemantic,
  TaxCalculatorInputFieldType,
  TaxCalculatorOutputFieldSemantic,
  TaxCalculatorOutputFieldType,
} from '@island.is/web/graphql/schema'

import type { OutputFieldContract } from '../contract'
import type {
  ApplicableField,
  ApplicableFields,
  FormValues,
} from './applicability'
import { isUsedForCalculation } from './applicability'
import { formatOutputValue } from './format'
import { inputSemantic, outputSemantic } from './numberType'
import { monthOptions } from './optionSources'
import type { OutputValues } from './outputValues'
import { optionLabel } from './text'
import { toTypedValue } from './values'

export interface CalculatorTokenValues {
  input: Map<string, string>
  output: Map<string, string>
}

const OUTPUT_SEMANTIC: Record<
  TaxCalculatorInputFieldSemantic,
  TaxCalculatorOutputFieldSemantic
> = {
  [TaxCalculatorInputFieldSemantic.Currency]:
    TaxCalculatorOutputFieldSemantic.Currency,
  [TaxCalculatorInputFieldSemantic.Percentage]:
    TaxCalculatorOutputFieldSemantic.Percentage,
  [TaxCalculatorInputFieldSemantic.Year]: TaxCalculatorOutputFieldSemantic.Year,
  [TaxCalculatorInputFieldSemantic.Month]:
    TaxCalculatorOutputFieldSemantic.Month,
  [TaxCalculatorInputFieldSemantic.Count]:
    TaxCalculatorOutputFieldSemantic.Count,
}

const formatInput = (
  { field, contractField }: ApplicableField,
  raw: unknown,
  locale: Locale,
): string | undefined => {
  const typed = toTypedValue(raw, contractField.type)
  if (typed === undefined) return undefined

  switch (contractField.type) {
    case TaxCalculatorInputFieldType.Select:
      return optionLabel(field, String(typed), locale)

    case TaxCalculatorInputFieldType.Number: {
      if (typeof typed !== 'number') return undefined
      const semantic = inputSemantic(contractField, field.numberType)
      if (semantic === TaxCalculatorInputFieldSemantic.Month) {
        return monthOptions(locale).find(
          (option) => option.value === String(typed),
        )?.label
      }
      return formatOutputValue(
        { type: TaxCalculatorOutputFieldType.Number, numberValue: typed },
        semantic && OUTPUT_SEMANTIC[semantic],
        locale,
      )
    }

    case TaxCalculatorInputFieldType.Boolean:
      return formatOutputValue(
        {
          type: TaxCalculatorOutputFieldType.Boolean,
          booleanValue: Boolean(typed),
        },
        undefined,
        locale,
      )

    case TaxCalculatorInputFieldType.Date: {
      const date = new Date(String(typed))
      return Number.isNaN(date.getTime())
        ? undefined
        : formatOutputValue(
            { type: TaxCalculatorOutputFieldType.Date, dateValue: date },
            undefined,
            locale,
          )
    }

    case TaxCalculatorInputFieldType.String:
      return String(typed)

    default: {
      const unhandled: never = contractField.type
      return unhandled
    }
  }
}

export const collectInputTokenValues = (
  applicable: ApplicableFields,
  values: FormValues,
  locale: Locale,
): Map<string, string> => {
  const tokens = new Map<string, string>()

  for (const [key, entry] of applicable) {
    if (!isUsedForCalculation(entry)) continue
    const formatted = formatInput(entry, values[key], locale)
    if (formatted !== undefined) tokens.set(key, formatted)
  }

  return tokens
}

const configuredNumberType = (config: CalculatorConfig, key: string) => {
  const placed = config.outputSections
    .flatMap((section) => section.fields.filter(isOutputValueField))
    .find((field) => field.key === key)
  if (placed) return placed.numberType
  return config.outputTotal.key === key
    ? config.outputTotal.numberType
    : undefined
}

export const collectOutputTokenValues = (
  config: CalculatorConfig,
  contract: OutputFieldContract,
  values: OutputValues,
  locale: Locale,
): Map<string, string> => {
  const tokens = new Map<string, string>()

  for (const [key, value] of values) {
    const contractField = contract.get(key)
    if (
      !contractField ||
      contractField.type === TaxCalculatorOutputFieldType.Array ||
      contractField.type === TaxCalculatorOutputFieldType.Object
    ) {
      continue
    }

    const formatted = formatOutputValue(
      value,
      outputSemantic(contractField, configuredNumberType(config, key)),
      locale,
    )
    if (formatted !== undefined) tokens.set(key, formatted)
  }

  return tokens
}

const escapeMarkdown = (text: string) =>
  text.replace(/[\\`*_{}[\]()#+\-.!|<>&~:@]/g, '\\$&')

export const resolveCalculatorText = (
  text: string,
  tokens: CalculatorTokenValues,
  { markdown = false }: { markdown?: boolean } = {},
): string | undefined => {
  let missing = false
  const resolved = replaceCalculatorTokens(text, ({ source, key }) => {
    const value = tokens[source].get(key)
    if (value === undefined) {
      missing = true
      return ''
    }
    return markdown ? escapeMarkdown(value) : value
  })
  return missing ? undefined : resolved
}
