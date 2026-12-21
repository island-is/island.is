import { ChangeEvent, PropsWithChildren } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { FormProvider, useForm } from 'react-hook-form'
import { buildCustomField } from '@island.is/application/core'
import { createApplication } from '@island.is/application/testing'
import { OvernightStayCalendar } from './OvernightStayCalendar'

jest.mock('@island.is/island-ui/core', () => {
  const React = jest.requireActual<typeof import('react')>('react')

  return {
    Box: ({ children }: PropsWithChildren) =>
      React.createElement('div', null, children),
    Text: ({ children, id }: PropsWithChildren<{ id?: string }>) =>
      React.createElement('div', { id }, children),
    VisuallyHidden: ({ children, id }: PropsWithChildren<{ id?: string }>) =>
      React.createElement('span', { id }, children),
    ErrorMessage: ({ children }: PropsWithChildren) =>
      React.createElement('span', null, children),
    Checkbox: ({
      id,
      label,
      checked,
      onChange,
    }: {
      id: string
      label: string
      checked: boolean
      onChange: (event: ChangeEvent<HTMLInputElement>) => void
    }) =>
      React.createElement(
        'label',
        { htmlFor: id },
        React.createElement('input', {
          id,
          type: 'checkbox',
          checked,
          onChange,
        }),
        label,
      ),
  }
})

jest.mock(
  '../../../../../ui-components/src/components/AnnualMultiRangeCalendar/AnnualMultiRangeCalendar.css',
  () => ({}),
)

const field = buildCustomField({
  id: 'visits',
  component: 'OvernightStayCalendar',
})
const application = createApplication()
const checkboxName =
  'Gestur gisti nóttina frá 31. desember 2026 til 1. janúar 2027'

const renderCalendar = (visits: Array<{ from: string; to: string }> = []) => {
  const Harness = () => {
    const form = useForm({ defaultValues: { year: '2026', visits } })

    return (
      <IntlProvider locale="is" defaultLocale="is">
        <FormProvider {...form}>
          <OvernightStayCalendar field={field} application={application} />
        </FormProvider>
      </IntlProvider>
    )
  }

  render(<Harness />)
}

describe('OvernightStayCalendar New Year checkbox', () => {
  it('appears when 31 December is selected as a range end and tracks the night', () => {
    renderCalendar()

    expect(screen.queryByRole('checkbox', { name: checkboxName })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '29. Desember 2026' }))
    expect(screen.queryByRole('checkbox', { name: checkboxName })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '31. Desember 2026' }))

    const checkbox = screen.getByRole('checkbox', { name: checkboxName })
    expect((checkbox as HTMLInputElement).checked).toBe(false)
    fireEvent.click(checkbox)
    expect((checkbox as HTMLInputElement).checked).toBe(true)
    fireEvent.click(checkbox)
    expect((checkbox as HTMLInputElement).checked).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: '30. Desember 2026' }))
    expect(screen.queryByRole('checkbox', { name: checkboxName })).toBeNull()
  })

  it('allows selecting only the night of 31 December', () => {
    renderCalendar()

    fireEvent.click(screen.getByRole('button', { name: '31. Desember 2026' }))
    const checkbox = screen.getByRole('checkbox', { name: checkboxName })
    fireEvent.click(checkbox)
    expect((checkbox as HTMLInputElement).checked).toBe(true)
    fireEvent.click(checkbox)
    expect(screen.queryByRole('checkbox', { name: checkboxName })).toBeNull()
  })

  it('hides the checkbox when a pending 31 December selection is cancelled', () => {
    renderCalendar()

    const newYearsEve = screen.getByRole('button', {
      name: '31. Desember 2026',
    })
    fireEvent.click(newYearsEve)
    expect(screen.getByRole('checkbox', { name: checkboxName })).toBeTruthy()
    fireEvent.click(newYearsEve)
    expect(screen.queryByRole('checkbox', { name: checkboxName })).toBeNull()
  })

  it('shows the checkbox checked for a previously saved New Year night', () => {
    renderCalendar([{ from: '2026-12-29', to: '2027-01-01' }])

    expect(
      (screen.getByRole('checkbox', { name: checkboxName }) as HTMLInputElement)
        .checked,
    ).toBe(true)
  })
})
