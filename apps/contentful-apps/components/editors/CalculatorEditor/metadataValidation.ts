import type { CalculatorConfig } from '@island.is/tax-calculators'
import { isInputValueField } from '@island.is/tax-calculators'

import { TaxCalculatorOutputFieldType } from '../../../graphql/schema'
import type { InputFieldContract, OutputFieldContract } from './contract'
import {
  hasUnknownTokens,
  inputTokenOptions,
  outputTokenOptions,
} from './tokens'

export const hasMetadataValidationError = (
  config: CalculatorConfig,
  inputContract: InputFieldContract,
  outputContract: OutputFieldContract,
) => {
  const inputValueFields = (config.inputSections ?? []).flatMap((section) =>
    section.fields.filter(isInputValueField),
  )

  if (inputValueFields.some((field) => field.key && !field.label?.is?.trim())) {
    return true
  }

  const placedInputKeys = new Set(
    inputValueFields.map((field) => field.key).filter(Boolean),
  )

  if (
    [...inputContract.values()].some(
      (field) => field.required && !placedInputKeys.has(field.key),
    )
  ) {
    return true
  }

  if (
    inputValueFields.some((field) => field.key && !inputContract.has(field.key))
  ) {
    return true
  }

  if (
    inputValueFields.some(
      (field) =>
        field.optionLabelsEnabled &&
        (inputContract.get(field.key)?.options ?? []).some(
          (option) => !field.optionLabels?.[option]?.is?.trim(),
        ),
    )
  ) {
    return true
  }

  if (config.outputTotal.key && !outputContract.has(config.outputTotal.key)) {
    return true
  }

  const inputTokens = inputTokenOptions(
    config.inputSections ?? [],
    inputContract,
  )
  const allTokens = [
    ...inputTokens,
    ...outputTokenOptions(config.outputSections ?? [], outputContract),
  ]

  if (
    (config.inputSections ?? []).some((section) =>
      section.fields.some(
        (field) =>
          field.kind === 'content' &&
          hasUnknownTokens(field.content, inputTokens),
      ),
    ) ||
    (config.outputSections ?? []).some((section) =>
      section.fields.some((field) =>
        hasUnknownTokens(
          field.kind === 'content' ? field.content : field.label,
          allTokens,
        ),
      ),
    )
  ) {
    return true
  }

  return (config.outputSections ?? []).some((section) =>
    section.fields.some((field) => {
      if (field.kind !== 'value' || !field.key) return false
      const metadata = outputContract.get(field.key)
      if (!metadata) return true
      const itemFields = field.itemFields ?? []
      if (itemFields.length === 0) return false
      if (
        metadata.type !== TaxCalculatorOutputFieldType.Array &&
        metadata.type !== TaxCalculatorOutputFieldType.Object
      ) {
        return true
      }
      const allowedKeys = new Set(
        (metadata.itemFields ?? []).map((item) => item.key),
      )
      return itemFields.some((item) => item.key && !allowedKeys.has(item.key))
    }),
  )
}
