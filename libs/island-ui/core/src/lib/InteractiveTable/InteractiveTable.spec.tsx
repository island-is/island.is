import React from 'react'
import { render, within } from '@testing-library/react'

import { InteractiveTable } from './InteractiveTable'

it('names the column separately from its help button and keeps help on all mobile cards', () => {
  const { getByRole, getAllByText } = render(
    <InteractiveTable
      mobileTitleKey="month"
      data={[
        { month: 'April', fee: 10 },
        { month: 'March', fee: 20 },
      ]}
      columns={[
        {
          accessorKey: 'month',
          header: 'Month',
          footer: 'Total',
          enableSorting: false,
        },
        {
          accessorKey: 'fee',
          header: () => (
            <>
              Fee<button type="button">Explain fee</button>
            </>
          ),
          meta: { headerLabel: 'Fee' },
          enableSorting: false,
          footer: '30',
        },
      ]}
    />,
  )

  const header = getByRole('columnheader', { name: 'Fee' })
  expect(
    within(header).getByRole('button', { name: 'Explain fee' }),
  ).toBeTruthy()
  const mobileButtons = getAllByText('Explain fee').filter(
    (button) => !button.closest('table'),
  )
  // Two monthly cards and the totals card.
  expect(mobileButtons).toHaveLength(3)
})
