import type {
  CalculatorInputSection,
  CalculatorOutputSection,
  CalculatorTokenSource,
} from '@island.is/tax-calculators'
import {
  calculatorToken,
  findCalculatorTokens,
  isInputValueField,
  isOutputValueField,
} from '@island.is/tax-calculators'

import { TaxCalculatorOutputFieldType } from '../../../graphql/schema'
import type { InputFieldContract, OutputFieldContract } from './contract'

export interface CalculatorTokenOption {
  source: CalculatorTokenSource
  key: string
  label: string
  placed: boolean
}

export const inputTokenOptions = (
  sections: CalculatorInputSection[],
  contract: InputFieldContract,
): CalculatorTokenOption[] =>
  sections
    .flatMap((section) => section.fields.filter(isInputValueField))
    .filter((field) => field.key && contract.has(field.key))
    .map((field) => ({
      source: 'input',
      key: field.key,
      label: field.label?.is?.trim() || field.key,
      placed: true,
    }))

export const outputTokenOptions = (
  sections: CalculatorOutputSection[],
  contract: OutputFieldContract,
): CalculatorTokenOption[] => {
  const outputFields = sections.flatMap((section) =>
    section.fields.filter(isOutputValueField),
  )
  const placedKeys = new Set(outputFields.map((field) => field.key))
  const placedLabels = new Map(
    outputFields
      .filter((field) => field.key && field.label?.is?.trim())
      .map((field) => [field.key, field.label?.is?.trim() ?? field.key]),
  )
  return [...contract.values()]
    .filter(
      (field) =>
        field.type !== TaxCalculatorOutputFieldType.Array &&
        field.type !== TaxCalculatorOutputFieldType.Object,
    )
    .map((field) => ({
      source: 'output',
      key: field.key,
      label: placedLabels.get(field.key) ?? field.key,
      placed: placedKeys.has(field.key),
    }))
}

export const unknownTokens = (
  text: string | undefined,
  options: CalculatorTokenOption[],
): string[] => {
  const known = new Set(
    options.map((option) => calculatorToken(option.source, option.key)),
  )
  return [
    ...new Set(
      findCalculatorTokens(text)
        .map((token) => calculatorToken(token.source, token.key))
        .filter((token) => !known.has(token)),
    ),
  ]
}

export const hasUnknownTokens = (
  value: { is?: string; en?: string } | undefined,
  options: CalculatorTokenOption[],
) =>
  unknownTokens(value?.is, options).length > 0 ||
  unknownTokens(value?.en, options).length > 0
