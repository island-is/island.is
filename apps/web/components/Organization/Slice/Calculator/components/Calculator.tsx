import { useEffect, useMemo, useState } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { useMeasure } from 'react-use'
import { useLazyQuery, useQuery } from '@apollo/client'

import {
  AlertMessage,
  Box,
  Button,
  Divider,
  SkeletonLoader,
  Stack,
  Text,
  VisuallyHidden,
} from '@island.is/island-ui/core'
import type { Locale } from '@island.is/shared/types'
import type { CalculatorConfig } from '@island.is/tax-calculators'
import {
  calculatorConfigSchema,
  collectInputSectionToggles,
} from '@island.is/tax-calculators'
import {
  Calculator as CalculatorSlice,
  GetTaxCalculatorCalculationQuery,
  GetTaxCalculatorCalculationQueryVariables,
  GetTaxCalculatorQuery,
  GetTaxCalculatorQueryVariables,
  TaxCalculatorCalculationErrorCode,
  TaxCalculatorInputFieldSemantic,
  TaxCalculatorType,
} from '@island.is/web/graphql/schema'
import { useI18n } from '@island.is/web/i18n'
import {
  GET_TAX_CALCULATOR,
  GET_TAX_CALCULATOR_CALCULATION,
} from '@island.is/web/screens/queries/TaxCalculators'

import {
  type OutputFieldContract,
  toInputFieldContract,
  toOutputFieldContract,
} from '../contract'
import {
  type ApplicableField,
  canSubmit,
  collectApplicableFields,
  isUsedForCalculation,
} from '../utils/applicability'
import {
  collectUnplacedRequiredKeys,
  reportCalculationErrors,
  reportConfigParseIssues,
  reportContractDiagnostics,
} from '../utils/diagnostics'
import { formatOutputValue } from '../utils/format'
import { inputSemantic, outputSemantic } from '../utils/numberType'
import { LOCALE_TAG } from '../utils/optionSources'
import { type OutputValues, toOutputValues } from '../utils/outputValues'
import { toInputFieldValues } from '../utils/serialize'
import { CALCULATOR_MESSAGES, localized } from '../utils/text'
import {
  type CalculatorTokenValues,
  collectInputTokenValues,
  collectOutputTokenValues,
} from '../utils/tokens'
import { CalculatorResults, collectVisibleSections } from './CalculatorResults'
import { CalculatorSection } from './CalculatorSection'

interface CalculatorProps {
  slice: CalculatorSlice
}

interface FormProps {
  calculatorType: TaxCalculatorType
  config: CalculatorConfig
}

interface PrimaryResultProps {
  config: CalculatorConfig
  contract: OutputFieldContract
  values: OutputValues
  locale: Locale
}

type CalculationResponse = NonNullable<
  GetTaxCalculatorCalculationQuery['taxCalculatorCalculate']
>

const errorText = (code: TaxCalculatorCalculationErrorCode) => {
  switch (code) {
    case TaxCalculatorCalculationErrorCode.InvalidValue:
    case TaxCalculatorCalculationErrorCode.MissingRequiredValue:
    case TaxCalculatorCalculationErrorCode.InapplicableValue:
    case TaxCalculatorCalculationErrorCode.UnknownField:
    case TaxCalculatorCalculationErrorCode.DuplicateField:
      return CALCULATOR_MESSAGES.invalidValue
    case TaxCalculatorCalculationErrorCode.CalculationFailed:
      return CALCULATOR_MESSAGES.calculationError
    case TaxCalculatorCalculationErrorCode.EmptyResult:
      return CALCULATOR_MESSAGES.emptyResult
    default: {
      const unhandled: never = code
      return unhandled
    }
  }
}

const INT32_MIN = -2147483648
const INT32_MAX = 2147483647

const rangeMessage = (
  min: number | undefined,
  max: number | undefined,
  integer: boolean | undefined,
) => {
  if (min !== undefined && max !== undefined) {
    return integer
      ? CALCULATOR_MESSAGES.wholeNumberInRange
      : CALCULATOR_MESSAGES.numberInRange
  }
  if (min !== undefined) {
    return integer
      ? CALCULATOR_MESSAGES.wholeNumberAtLeast
      : CALCULATOR_MESSAGES.numberAtLeast
  }
  return integer
    ? CALCULATOR_MESSAGES.wholeNumberAtMost
    : CALCULATOR_MESSAGES.numberAtMost
}

const rangeText = (
  { field, contractField }: ApplicableField,
  locale: Locale,
) => {
  const min = contractField.min === INT32_MIN ? undefined : contractField.min
  const max = contractField.max === INT32_MAX ? undefined : contractField.max
  if (min === undefined && max === undefined) return undefined

  const number = new Intl.NumberFormat(LOCALE_TAG[locale], {
    useGrouping:
      inputSemantic(contractField, field.numberType) !==
      TaxCalculatorInputFieldSemantic.Year,
  })

  return localized(rangeMessage(min, max, contractField.integer), locale)
    ?.replace('{min}', min === undefined ? '' : number.format(min))
    .replace('{max}', max === undefined ? '' : number.format(max))
}

const resolvePrimaryResult = (
  config: CalculatorConfig,
  contract: OutputFieldContract,
  values: OutputValues,
  locale: Locale,
) => {
  const { outputTotal } = config

  const contractField = contract.get(outputTotal.key)
  if (!contractField) return undefined

  const label = localized(outputTotal.label, locale)
  if (!label) return undefined

  const value = values.get(outputTotal.key)
  if (!value) return undefined

  const formatted = formatOutputValue(
    value,
    outputSemantic(contractField, outputTotal.numberType),
    locale,
  )
  if (formatted === undefined) return undefined

  return { label, formatted }
}

const CalculatorPrimaryResult = ({
  config,
  contract,
  values,
  locale,
}: PrimaryResultProps) => {
  const primaryResult = resolvePrimaryResult(config, contract, values, locale)

  if (!primaryResult) return null

  return (
    <Stack space={2}>
      <Box>
        <Stack space={1}>
          <Text variant="h5" as="h2">
            {primaryResult.label}
          </Text>
          <Text variant="h1" as="p">
            {primaryResult.formatted}
          </Text>
        </Stack>
      </Box>
      <Divider />
    </Stack>
  )
}

const CalculatorForm = ({ calculatorType, config }: FormProps) => {
  const { activeLocale } = useI18n()
  const methods = useForm({ shouldUnregister: true })

  const [toggles, setToggles] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      collectInputSectionToggles(config).map((toggle) => [toggle.key, false]),
    ),
  )

  const [submitted, setSubmitted] = useState<string>()
  const [submittedInputTokens, setSubmittedInputTokens] = useState<
    Map<string, string>
  >(() => new Map())
  const [response, setResponse] = useState<CalculationResponse>()
  const [calculationRequestFailed, setCalculationRequestFailed] =
    useState(false)
  const [hasShownResult, setHasShownResult] = useState(false)
  const [resultRef, { height: resultHeight }] = useMeasure<HTMLDivElement>()

  const { data, loading, error } = useQuery<
    GetTaxCalculatorQuery,
    GetTaxCalculatorQueryVariables
  >(GET_TAX_CALCULATOR, { variables: { type: calculatorType } })

  const inputContract = useMemo(
    () => toInputFieldContract(data?.taxCalculator.inputFields ?? []),
    [data],
  )

  const outputContract = useMemo(
    () => toOutputFieldContract(data?.taxCalculator.outputFields ?? []),
    [data],
  )

  const values = useWatch({ control: methods.control })

  const applicable = useMemo(
    () =>
      collectApplicableFields(
        config,
        inputContract,
        toggles,
        values,
        activeLocale,
      ),
    [config, inputContract, toggles, values, activeLocale],
  )

  const payload = useMemo(
    () => toInputFieldValues(applicable, values),
    [applicable, values],
  )

  const inputTokens = useMemo(
    () => collectInputTokenValues(applicable, values, activeLocale),
    [applicable, values, activeLocale],
  )

  const hasUnplacedRequiredFields = useMemo(
    () => collectUnplacedRequiredKeys(config, inputContract).length > 0,
    [config, inputContract],
  )

  const snapshot = useMemo(() => JSON.stringify(payload), [payload])

  /* `network-only`: the response carries no `id`, so the default policy would
   * normalize it under ROOT_QUERY and replay an errored response on retry. */
  const [calculate, { loading: calculating }] = useLazyQuery<
    GetTaxCalculatorCalculationQuery,
    GetTaxCalculatorCalculationQueryVariables
  >(GET_TAX_CALCULATOR_CALCULATION, { fetchPolicy: 'network-only' })

  useEffect(() => {
    if (!data) return

    reportContractDiagnostics({
      calculatorType,
      config,
      inputContract,
      outputContract,
      locale: activeLocale,
    })
  }, [
    data,
    calculatorType,
    config,
    inputContract,
    outputContract,
    activeLocale,
  ])

  if (loading) return <SkeletonLoader height={64} repeat={4} space={2} />

  if (error || !data?.taxCalculator) {
    return (
      <AlertMessage
        type="error"
        title={localized(CALCULATOR_MESSAGES.loadError, activeLocale) ?? ''}
      />
    )
  }

  const onSubmit = async () => {
    setSubmitted(snapshot)
    setSubmittedInputTokens(inputTokens)
    setCalculationRequestFailed(false)

    try {
      const result = await calculate({
        variables: { input: { type: calculatorType, values: payload } },
      })

      if (result.error || !result.data?.taxCalculatorCalculate) {
        setResponse(undefined)
        setCalculationRequestFailed(true)
        return
      }

      reportCalculationErrors(
        calculatorType,
        result.data.taxCalculatorCalculate.errors,
      )
      setResponse(result.data.taxCalculatorCalculate)
      if (result.data.taxCalculatorCalculate.errors.length === 0) {
        setHasShownResult(true)
      }
    } catch {
      setResponse(undefined)
      setCalculationRequestFailed(true)
    }
  }

  const isCurrent = submitted === snapshot
  const shown = isCurrent && !calculating ? response : undefined
  const failed = isCurrent && !calculating && calculationRequestFailed

  const fieldErrors = new Map<string, string>()
  const alerts: string[] = failed
    ? [localized(CALCULATOR_MESSAGES.calculationError, activeLocale) ?? '']
    : []

  for (const returned of shown?.errors ?? []) {
    const entry = returned.key ? applicable.get(returned.key) : undefined
    const text =
      (returned.code === TaxCalculatorCalculationErrorCode.InvalidValue && entry
        ? rangeText(entry, activeLocale)
        : undefined) ??
      localized(errorText(returned.code), activeLocale) ??
      ''

    if (returned.key && entry && isUsedForCalculation(entry)) {
      fieldErrors.set(returned.key, text)
    } else if (!alerts.includes(text)) {
      alerts.push(text)
    }
  }

  const calculation =
    response && response.errors.length === 0 ? response.calculation : undefined
  const outputValues = calculation ? toOutputValues(calculation) : undefined
  const resultTokens: CalculatorTokenValues | undefined = outputValues && {
    input: submittedInputTokens,
    output: collectOutputTokenValues(
      config,
      outputContract,
      outputValues,
      activeLocale,
    ),
  }

  const hasResults =
    outputValues !== undefined &&
    resultTokens !== undefined &&
    (resolvePrimaryResult(
      config,
      outputContract,
      outputValues,
      activeLocale,
    ) !== undefined ||
      collectVisibleSections(
        config,
        outputContract,
        outputValues,
        resultTokens,
        activeLocale,
      ).length > 0)

  const announcement = calculating
    ? localized(CALCULATOR_MESSAGES.calculating, activeLocale)
    : alerts[0] ??
      (fieldErrors.size > 0
        ? localized(CALCULATOR_MESSAGES.fieldErrors, activeLocale)
        : hasResults
        ? shown
          ? localized(CALCULATOR_MESSAGES.resultReady, activeLocale)
          : !isCurrent
          ? localized(CALCULATOR_MESSAGES.staleResult, activeLocale)
          : undefined
        : shown && shown.errors.length === 0
        ? localized(CALCULATOR_MESSAGES.emptyResult, activeLocale)
        : undefined)

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(onSubmit)} noValidate>
        <Box background="blue100" borderRadius="large" padding={[3, 3, 5]}>
          <Stack space={5}>
            {config.inputSections.map((section) => (
              <CalculatorSection
                key={section.key}
                section={section}
                applicable={applicable}
                locale={activeLocale}
                inputTokens={inputTokens}
                toggles={toggles}
                errors={fieldErrors}
                onToggle={(key, checked) =>
                  setToggles((current) => ({ ...current, [key]: checked }))
                }
              />
            ))}
            <Box>
              {hasUnplacedRequiredFields && (
                <Box marginBottom={3}>
                  <AlertMessage
                    type="error"
                    title={
                      localized(
                        CALCULATOR_MESSAGES.incompleteConfig,
                        activeLocale,
                      ) ?? ''
                    }
                  />
                </Box>
              )}
              <Button
                type="submit"
                loading={calculating}
                disabled={
                  hasUnplacedRequiredFields || !canSubmit(applicable, values)
                }
              >
                {localized(
                  hasShownResult
                    ? CALCULATOR_MESSAGES.recalculate
                    : CALCULATOR_MESSAGES.submit,
                  activeLocale,
                )}
              </Button>
            </Box>

            {alerts.map((title) => (
              <AlertMessage key={title} type="error" title={title} />
            ))}

            {shown && shown.errors.length === 0 && !hasResults && (
              <AlertMessage
                type="info"
                title={
                  localized(CALCULATOR_MESSAGES.emptyResult, activeLocale) ?? ''
                }
              />
            )}

            {(calculating || (hasResults && outputValues)) && (
              <Box
                background="white"
                borderRadius="large"
                padding={[3, 3, 4]}
                aria-busy={calculating}
                opacity={!calculating && !isCurrent ? 0.5 : undefined}
              >
                {calculating || !outputValues || !resultTokens ? (
                  resultHeight > 0 ? (
                    <SkeletonLoader height={resultHeight} />
                  ) : (
                    <SkeletonLoader height={64} repeat={4} space={2} />
                  )
                ) : (
                  <Box ref={resultRef}>
                    {!isCurrent && (
                      <VisuallyHidden>
                        {localized(
                          CALCULATOR_MESSAGES.staleResult,
                          activeLocale,
                        )}
                      </VisuallyHidden>
                    )}
                    <Stack space={3}>
                      <CalculatorPrimaryResult
                        config={config}
                        contract={outputContract}
                        values={outputValues}
                        locale={activeLocale}
                      />
                      <CalculatorResults
                        config={config}
                        contract={outputContract}
                        values={outputValues}
                        tokens={resultTokens}
                        locale={activeLocale}
                      />
                    </Stack>
                  </Box>
                )}
              </Box>
            )}
          </Stack>
          <div role="status">
            <VisuallyHidden>{announcement}</VisuallyHidden>
          </div>
        </Box>
      </form>
    </FormProvider>
  )
}

const Calculator = ({ slice }: CalculatorProps) => {
  const parsed = useMemo(
    () => calculatorConfigSchema.safeParse(slice.configJson),
    [slice.configJson],
  )

  useEffect(() => {
    if (parsed.success) return
    reportConfigParseIssues(slice.id, parsed.error.issues)
  }, [parsed, slice.id])

  if (!slice.calculatorType || !parsed.success) return null

  return (
    <CalculatorForm
      calculatorType={slice.calculatorType}
      config={parsed.data}
    />
  )
}

export default Calculator
