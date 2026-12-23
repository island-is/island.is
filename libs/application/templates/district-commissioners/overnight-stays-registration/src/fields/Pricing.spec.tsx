import { PropsWithChildren, ReactNode } from 'react'
import { render, screen, within } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { FormProvider, useForm } from 'react-hook-form'
import { buildCustomField } from '@island.is/application/core'
import { createApplication } from '@island.is/application/testing'
import { Pricing } from './Pricing'

jest.mock('@island.is/island-ui/core', () => {
  const React = jest.requireActual<typeof import('react')>('react')
  const Container = ({ children }: PropsWithChildren) =>
    React.createElement('div', null, children)

  return {
    AlertMessage: ({
      title,
      message,
    }: {
      title: ReactNode
      message: ReactNode
    }) => React.createElement('div', { role: 'alert' }, title, message),
    Box: Container,
    BulletList: ({ children }: PropsWithChildren) =>
      React.createElement('ul', null, children),
    Bullet: ({ children }: PropsWithChildren) =>
      React.createElement('li', null, children),
    Button: Container,
    GridColumn: Container,
    GridRow: Container,
    RadioButton: () => null,
    Text: Container,
  }
})

jest.mock('./PricingRows', () => ({
  MonthlyAmountRows: () => null,
  PerVisitAmountRows: () => null,
}))
jest.mock('./PricingMethodModal', () => ({ PricingMethodModal: () => null }))
jest.mock('./styles.css', () => ({}))

const guidance =
  'Ef gistitímabil nær yfir áramót þarf að gæta þess að skilyrði fyrir skráningu heimagistingar séu uppfyllt á báðum almanaksárum og sækja um endurnýjun skráningar á nýju ári eins fljótt og unnt er.'
const field = buildCustomField({ id: 'pricing', component: 'Pricing' })
const application = createApplication()

const renderPricing = (
  method: 'monthly' | 'perVisit',
  visits: Array<{ from: string; to: string }>,
  messages: Record<string, string> = {},
) => {
  const Harness = () => {
    const form = useForm({
      defaultValues: { year: '2026', visits, pricing: { method } },
    })
    return (
      <IntlProvider locale="is" defaultLocale="is" messages={messages}>
        <FormProvider {...form}>
          <Pricing field={field} application={application} />
        </FormProvider>
      </IntlProvider>
    )
  }
  render(<Harness />)
}

describe('month boundary list', () => {
  const visits = [
    { from: '2026-01-30', to: '2026-02-02' },
    { from: '2026-03-30', to: '2026-04-02' },
    { from: '2026-05-30', to: '2026-06-02' },
  ]

  it('uses the Icelandic conjunction for two month boundaries', () => {
    renderPricing('monthly', visits.slice(0, 2))

    expect(screen.getByRole('alert').textContent).toContain(
      'janúar/febrúar og mars/apríl',
    )
  })

  it('separates earlier month boundaries with commas', () => {
    renderPricing('monthly', visits)

    expect(screen.getByRole('alert').textContent).toContain(
      'janúar/febrúar, mars/apríl og maí/júní',
    )
  })

  it('uses the translated list message when provided', () => {
    renderPricing('monthly', visits.slice(0, 2), {
      'osr.application:pricingNoticePeriodsList': '{previous} and {last}',
    })

    expect(screen.getByRole('alert').textContent).toContain(
      'janúar/febrúar and mars/apríl',
    )
  })
})

describe.each(['monthly', 'perVisit'] as const)(
  'New Year registration guidance for %s pricing',
  (method) => {
    it('shows the guidance in the alert when the New Year night is included', () => {
      renderPricing(method, [{ from: '2026-12-29', to: '2027-01-01' }])

      expect(screen.getByRole('alert').textContent).toContain(guidance)
      expect(screen.getByRole('alert').textContent).toContain(
        'Nóttin til 1. janúar 2027 er talin með í desember 2026.',
      )
      expect(
        within(screen.getByRole('list')).getAllByRole('listitem'),
      ).toHaveLength(2)
    })

    it('does not show the guidance for a stay ending on 31 December', () => {
      renderPricing(method, [{ from: '2026-12-29', to: '2026-12-31' }])

      expect(screen.queryByText(guidance)).toBeNull()
    })

    it('does not add the guidance to a different month-boundary alert', () => {
      renderPricing(method, [{ from: '2026-07-30', to: '2026-08-02' }])

      expect(screen.getByRole('alert')).toBeTruthy()
      expect(screen.queryByText(guidance)).toBeNull()
      expect(
        within(screen.getByRole('list')).getAllByRole('listitem'),
      ).toHaveLength(1)
    })

    it('shows separate points for month boundaries and New Year', () => {
      renderPricing(method, [
        { from: '2026-07-30', to: '2026-08-02' },
        { from: '2026-12-29', to: '2027-01-01' },
      ])

      const items = within(screen.getByRole('list')).getAllByRole('listitem')
      expect(items).toHaveLength(3)
      expect(items[0].textContent).toContain(
        method === 'monthly'
          ? 'Skoðaðu gistingar í júlí/ágúst.'
          : 'Upphæðum gistitímabila sem ná yfir mánaðamót',
      )
      expect(items[1].textContent).toContain('Nóttin til 1. janúar 2027')
      expect(items[2].textContent).toBe(guidance)
    })
  },
)
