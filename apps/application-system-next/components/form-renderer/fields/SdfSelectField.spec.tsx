import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'

import type { SdfComponentData } from '../../../lib/graphql'
import { SdfSelectField } from './SdfSelectField'

type Children = { children?: React.ReactNode }

jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children }: Children) => <div>{children}</div>,
  Select: ({
    name,
    onChange,
  }: {
    name: string
    onChange: (option: { label: string; value: string }) => void
  }) => (
    <button
      type="button"
      data-testid={name}
      onClick={() => onChange({ label: 'Two', value: 'two' })}
    >
      choose
    </button>
  ),
}))

const renderField = (overrides: Partial<SdfComponentData> = {}) => {
  const calls: string[] = []
  const handleChange = jest.fn(() => calls.push('handleChange'))
  const onAnswerChange = jest.fn((id: string) => calls.push(`clear ${id}`))
  const dispatch = jest.fn(() => {
    calls.push('dispatch')
    return Promise.resolve(true)
  })

  render(
    <SdfSelectField
      component={
        {
          __typename: 'SdfSelectField',
          id: 'property',
          label: 'Property',
          options: [
            { label: 'One', value: 'one' },
            { label: 'Two', value: 'two' },
          ],
          ...overrides,
        } as SdfComponentData
      }
      currentValue="one"
      answers={{}}
      onAnswerChange={onAnswerChange}
      handleChange={handleChange}
      dispatch={dispatch}
      pendingRefetchTargets={[]}
      isRefetchPending={false}
    />,
  )

  return { calls, onAnswerChange, dispatch }
}

describe('SdfSelectField clearOnChange', () => {
  it('resets the named answers when another option is chosen', () => {
    const { onAnswerChange } = renderField({
      clearOnChange: ['units'],
      clearOnChangeDefaultValue: 'none',
    })

    fireEvent.click(screen.getByTestId('property'))

    expect(onAnswerChange).toHaveBeenCalledWith('units', 'none')
  })

  it('resets the answers before the refetch request is sent', () => {
    const { calls } = renderField({
      clearOnChange: ['units'],
      refetchTargets: ['units'],
    })

    fireEvent.click(screen.getByTestId('property'))

    expect(calls).toEqual(['handleChange', 'clear units', 'dispatch'])
  })

  it('resets nothing when clearOnChange is not set', () => {
    const { onAnswerChange } = renderField()

    fireEvent.click(screen.getByTestId('property'))

    expect(onAnswerChange).not.toHaveBeenCalled()
  })
})
