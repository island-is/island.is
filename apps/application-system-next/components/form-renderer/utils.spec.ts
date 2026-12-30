import type { SdfComponentData } from '../../lib/graphql'
import { clearDependentAnswers } from './utils'

const component = (overrides: Partial<SdfComponentData>) =>
  ({ id: 'property', ...overrides } as SdfComponentData)

describe('clearDependentAnswers', () => {
  it('resets each answer to an empty string by default', () => {
    const onAnswerChange = jest.fn()

    clearDependentAnswers(
      component({ clearOnChange: ['units', 'notes'] }),
      onAnswerChange,
    )

    expect(onAnswerChange.mock.calls).toEqual([
      ['units', ''],
      ['notes', ''],
    ])
  })

  it('resets to the default value when the component has one', () => {
    const onAnswerChange = jest.fn()

    clearDependentAnswers(
      component({ clearOnChange: ['units'], clearOnChangeDefaultValue: [] }),
      onAnswerChange,
    )

    expect(onAnswerChange).toHaveBeenCalledWith('units', [])
  })

  it('keeps a falsy default value instead of falling back to an empty string', () => {
    const onAnswerChange = jest.fn()

    clearDependentAnswers(
      component({ clearOnChange: ['count'], clearOnChangeDefaultValue: 0 }),
      onAnswerChange,
    )

    expect(onAnswerChange).toHaveBeenCalledWith('count', 0)
  })

  it('does nothing when the component has no clearOnChange', () => {
    const onAnswerChange = jest.fn()

    clearDependentAnswers(component({}), onAnswerChange)

    expect(onAnswerChange).not.toHaveBeenCalled()
  })
})
