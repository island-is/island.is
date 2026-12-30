import type { Locale } from '@island.is/shared/types'
import type {
  CalculatorInputValueField,
  CalculatorLocalizedText,
} from '@island.is/tax-calculators'

export const CALCULATOR_MESSAGES: Record<string, CalculatorLocalizedText> = {
  submit: { is: 'Reikna', en: 'Calculate' },
  recalculate: { is: 'Endurreikna', en: 'Recalculate' },
  calculating: { is: 'Reiknar…', en: 'Calculating…' },
  resultReady: { is: 'Niðurstöður reiknaðar', en: 'Results calculated' },
  staleResult: {
    is: 'Niðurstöður eru úreltar, reiknaðu aftur',
    en: 'These results are out of date, recalculate',
  },
  loadError: {
    is: 'Ekki tókst að sækja reiknivélina',
    en: 'Could not load the calculator',
  },
  incompleteConfig: {
    is: 'Ekki er hægt að reikna þar sem nauðsynlega reiti vantar í reiknivélina.',
    en: 'Calculation is unavailable because required fields are missing from the calculator.',
  },
  calculationError: {
    is: 'Ekki tókst að reikna',
    en: 'The calculation could not be completed',
  },
  emptyResult: {
    is: 'Engin niðurstaða fannst fyrir þessar forsendur',
    en: 'No result was found for these values',
  },
  invalidValue: { is: 'Ógilt gildi', en: 'Invalid value' },
  numberInRange: {
    is: 'Sláðu inn tölu á bilinu {min} til {max}',
    en: 'Enter a number from {min} to {max}',
  },
  wholeNumberInRange: {
    is: 'Sláðu inn heila tölu á bilinu {min} til {max}',
    en: 'Enter a whole number from {min} to {max}',
  },
  numberAtLeast: {
    is: 'Sláðu inn tölu sem er {min} eða hærri',
    en: 'Enter a number of {min} or more',
  },
  wholeNumberAtLeast: {
    is: 'Sláðu inn heila tölu sem er {min} eða hærri',
    en: 'Enter a whole number of {min} or more',
  },
  numberAtMost: {
    is: 'Sláðu inn tölu sem er {max} eða lægri',
    en: 'Enter a number of {max} or less',
  },
  wholeNumberAtMost: {
    is: 'Sláðu inn heila tölu sem er {max} eða lægri',
    en: 'Enter a whole number of {max} or less',
  },
  fieldErrors: {
    is: 'Leiðréttu villur í reitunum',
    en: 'Correct the errors in the fields',
  },
  yes: { is: 'Já', en: 'Yes' },
  no: { is: 'Nei', en: 'No' },
}

export interface CalculatorLabelledRow {
  key: string
  label?: CalculatorLocalizedText
}

export const localized = (
  value: CalculatorLocalizedText | undefined,
  locale: Locale,
): string | undefined => {
  if (!value) return undefined
  return locale === 'en' ? value.en || value.is : value.is
}

export const optionLabel = (
  field: CalculatorInputValueField,
  option: string,
  locale: Locale,
): string =>
  (field.optionLabelsEnabled
    ? localized(field.optionLabels?.[option], locale)
    : undefined) ?? option
