import React from 'react'
import { render, screen } from '@testing-library/react'

import { Checkbox } from './Checkbox'

describe(' Checkbox', () => {
  it('should render successfully', () => {
    const { baseElement } = render(<Checkbox name="c1" />)
    expect(baseElement).toBeTruthy()
  })
  it('references an externally rendered validation error', () => {
    render(
      <>
        <Checkbox name="c1" hasError errorId="list-error" />
        <span id="list-error">Required</span>
      </>,
    )
    expect(screen.getByRole('checkbox').getAttribute('aria-describedby')).toBe(
      'list-error',
    )
    expect(screen.getByRole('checkbox').getAttribute('aria-invalid')).toBe(
      'true',
    )
  })
})
