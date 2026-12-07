import type { SdfComponentData } from '../../lib/graphql'

/**
 * Resets the answers named in the component's `clearOnChange`. Call it when
 * the component's own answer changes, before any request that sends the
 * answers, so that request carries the reset values.
 */
export const clearDependentAnswers = (
  component: SdfComponentData,
  onAnswerChange: (fieldId: string, value: unknown) => void,
): void => {
  for (const fieldId of component.clearOnChange ?? []) {
    onAnswerChange(fieldId, component.clearOnChangeDefaultValue ?? '')
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const getObjectAnswer = (value: unknown): Record<string, unknown> =>
  isRecord(value) ? value : {}

export const getStringAnswerValue = (
  value: Record<string, unknown>,
  key: string,
): string => {
  const result = value[key]
  return typeof result === 'string' ? result : ''
}
