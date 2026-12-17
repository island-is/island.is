import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { Tooltip } from './Tooltip'

describe('Tooltip', () => {
  it('describes the focused icon and dismisses on Escape', async () => {
    const user = userEvent.setup()
    render(<Tooltip text="More information" />)

    await user.tab()
    const tooltip = await screen.findByRole('tooltip')
    const anchor = document.activeElement
    expect(anchor).toHaveAttribute('aria-describedby', tooltip.id)
    expect(anchor).toHaveAccessibleDescription('More information')

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
    expect(anchor).toHaveFocus()
  })

  it('closes when focus leaves the page from the trigger', async () => {
    const user = userEvent.setup()
    render(<Tooltip text="More information" />)

    await user.tab()
    await screen.findByRole('tooltip')
    await user.tab()
    expect(document.body).toHaveFocus()
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
  })

  it('names the default trigger from label and keeps the description', async () => {
    render(<Tooltip text="More information" label="Seller: details" />)
    await screen.findByTestId('icon-informationCircle')

    const trigger = screen.getByRole('button', { name: 'Seller: details' })
    expect(trigger).toHaveAccessibleDescription('More information')
  })

  it('keeps inline content open when moving from a child to the tooltip', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <>
        <span id="hint">Hint</span>
        <Tooltip text="More information" renderInPortal={false}>
          <button aria-describedby="hint">Details</button>
        </Tooltip>
      </>,
    )

    const anchor = screen.getByRole('button', { name: 'Details' })
    await user.hover(anchor)
    const tooltip = await screen.findByRole('tooltip')
    expect(container).toContainElement(tooltip)
    expect(anchor).toHaveAccessibleDescription('Hint More information')
    await user.hover(tooltip)
    expect(screen.getByRole('tooltip')).toBeVisible()
  })
})
