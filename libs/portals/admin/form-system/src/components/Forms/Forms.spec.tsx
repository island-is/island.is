import { FormStatus } from '@island.is/form-system/enums'
import { FormListItem } from '@island.is/form-system/graphql'
import { expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, within } from '@testing-library/react'
import {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  useContext,
} from 'react'
import { FormsContext } from '../../context/FormsContext'
import { Forms } from './Forms'
import type { SortColumn } from './components/Table/TableHeader'

const mockLoadStatusTotals = jest.fn()
const statusTotals = {
  formSystemFormStatusTotals: {
    published: 12,
    inDevelopment: 8,
    publishedBeingChanged: 0,
  },
}
const mockStatusTotalsResult = jest.fn<() => { data?: typeof statusTotals }>(
  () => ({ data: statusTotals }),
)

jest.mock('@apollo/client', () => ({
  useMutation: () => [jest.fn()],
  useLazyQuery: () => [mockLoadStatusTotals, mockStatusTotalsResult()],
}))
jest.mock('@island.is/form-system/graphql', () => ({
  CREATE_FORM: 'CREATE_FORM',
  GET_FORM_STATUS_TOTALS: 'GET_FORM_STATUS_TOTALS',
  IMPORT_FORM: 'IMPORT_FORM',
}))
jest.mock('react-router-dom', () => ({
  useNavigate: () => jest.fn(),
}))
jest.mock('react-intl', () => ({
  useIntl: () => ({
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
  }),
}))
jest.mock('@island.is/form-system/ui', () => ({
  m: {
    published: { defaultMessage: 'Útgefið' },
    inProgress: { defaultMessage: 'Í vinnslu' },
    publishedInProgress: { defaultMessage: 'Útgefið í vinnslu' },
    newForm: { defaultMessage: 'Nýtt' },
    importForm: { defaultMessage: 'Flytja inn' },
    name: { defaultMessage: 'Nafn' },
    lastModified: { defaultMessage: 'Síðast breytt' },
    state: { defaultMessage: 'Staða' },
    actions: { defaultMessage: 'Aðgerðir' },
  },
}))
jest.mock('../OrganizationSelect', () => ({
  OrganizationSelect: () => <section aria-label="Organization selection" />,
}))
jest.mock('../tableHeader.css', () => ({}))
jest.mock('./Forms.css', () => ({
  statusSummary: 'status-summary',
  status: {},
}))
jest.mock('./components/Table/TableHeader', () => ({
  TableHeader: ({ onSort }: { onSort: (column: SortColumn) => void }) => (
    <button onClick={() => onSort('name')}>Sort by name</button>
  ),
}))
jest.mock('./components/Table/TableRow', () => ({
  TableRow: ({ name }: { name: string }) => (
    <div data-testid="form-row">{name}</div>
  ),
}))
jest.mock('@island.is/island-ui/core', () => {
  const Container = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  )
  return {
    Box: ({
      children,
      onClick,
      role,
      'aria-hidden': hidden,
      'aria-label': label,
    }: HTMLAttributes<HTMLDivElement>) => (
      <div
        onClick={onClick}
        role={role}
        aria-hidden={hidden}
        aria-label={label}
      >
        {children}
      </div>
    ),
    GridRow: Container,
    GridColumn: Container,
    Text: Container,
    Tag: ({
      children,
      onClick,
      'aria-pressed': pressed,
    }: ButtonHTMLAttributes<HTMLButtonElement>) =>
      onClick ? (
        <button onClick={onClick} aria-pressed={pressed}>
          {children}
        </button>
      ) : (
        <span>{children}</span>
      ),
    Button: ({
      children,
      onClick,
    }: ButtonHTMLAttributes<HTMLButtonElement>) => (
      <button onClick={onClick}>{children}</button>
    ),
    FilterInput: ({
      placeholder,
      value,
      onChange,
    }: Pick<InputHTMLAttributes<HTMLInputElement>, 'placeholder' | 'value'> & {
      onChange: (value: string) => void
    }) => (
      <input
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    ),
    Icon: () => null,
    LoadingDots: () => <span data-testid="loading-dots" />,
  }
})

const FormsWithContext = ({
  forms,
  isAdmin = false,
}: {
  forms: FormListItem[]
  isAdmin?: boolean
}) => {
  const context = useContext(FormsContext)
  return (
    <FormsContext.Provider value={{ ...context, forms, isAdmin }}>
      <Forms />
    </FormsContext.Provider>
  )
}

const makeForms = (statuses: FormListItem['status'][]): FormListItem[] =>
  statuses.map((status, index) => ({
    id: `form-${index}`,
    name: { is: `Form ${index}` },
    modified: '2026-11-26T09:00:00Z',
    isInaccessible: false,
    status,
  }))

it('keeps the status header static while retaining name and date sorting', () => {
  const { TableHeader } = jest.requireActual<
    typeof import('./components/Table/TableHeader')
  >('./components/Table/TableHeader')
  const onSort = jest.fn()
  render(<TableHeader sortColumn={null} sortDirection="asc" onSort={onSort} />)

  fireEvent.click(screen.getByText('Staða'))
  expect(onSort).not.toHaveBeenCalled()

  fireEvent.click(screen.getByText('Nafn'))
  expect(onSort).toHaveBeenLastCalledWith('name')

  fireEvent.click(screen.getByText('Síðast breytt'))
  expect(onSort).toHaveBeenLastCalledWith('lastModified')
})

const expectCountsBelowSearch = (counts: [number, number, number]) => {
  const expected = [
    `Útgefið${counts[0]}`,
    `Í vinnslu${counts[1]}`,
    `Útgefið í vinnslu${counts[2]}`,
  ].join('')

  const search = screen.getByPlaceholderText('Sía eftir leitarorði')
  expect(search.nextElementSibling?.textContent).toBe(expected)
  expect(screen.getAllByText('Útgefið')).toHaveLength(1)
}

it('shows status totals below keyword search without a status filter button', () => {
  render(
    <FormsWithContext
      forms={makeForms([
        FormStatus.PUBLISHED,
        FormStatus.IN_DEVELOPMENT,
        FormStatus.PUBLISHED_BEING_CHANGED,
        FormStatus.PUBLISHED,
        FormStatus.PUBLISHED_BEING_CHANGED,
        FormStatus.PUBLISHED_BEING_CHANGED,
        FormStatus.ARCHIVED,
      ])}
    />,
  )

  expect(screen.queryByRole('button', { name: 'Opna síu' })).toBeNull()
  expectCountsBelowSearch([2, 1, 3])
})

it('shows non-clickable global totals above organization selection only for admins', () => {
  mockLoadStatusTotals.mockClear()
  const forms = makeForms([FormStatus.PUBLISHED])
  const { rerender } = render(<FormsWithContext forms={forms} />)

  expect(
    screen.queryByRole('region', { name: 'Organization selection' }),
  ).toBeNull()
  expect(mockLoadStatusTotals).not.toHaveBeenCalled()

  rerender(<FormsWithContext forms={forms} isAdmin />)

  const selection = screen.getByRole('region', {
    name: 'Organization selection',
  })
  const totals = selection.previousElementSibling
  if (!(totals instanceof HTMLElement)) throw new Error('Missing global totals')
  expect(totals.textContent).toBe(
    'Allar stofnanirÚtgefið12Í vinnslu8Útgefið í vinnslu0',
  )
  expect(within(totals).queryAllByRole('button')).toHaveLength(0)
  expect(screen.getByRole('button', { name: 'Útgefið' })).toBeTruthy()
  expect(mockLoadStatusTotals).toHaveBeenCalledTimes(1)

  rerender(
    <FormsWithContext forms={makeForms([FormStatus.IN_DEVELOPMENT])} isAdmin />,
  )
  expect(mockLoadStatusTotals).toHaveBeenCalledTimes(2)
})

it('shows loading dots in the reserved totals row until global totals arrive', () => {
  mockStatusTotalsResult.mockReturnValueOnce({})
  const forms = makeForms([FormStatus.PUBLISHED])
  const { rerender } = render(<FormsWithContext forms={forms} isAdmin />)
  const selection = screen.getByRole('region', {
    name: 'Organization selection',
  })
  const slot = selection.previousElementSibling
  if (!(slot instanceof HTMLElement)) throw new Error('Missing totals row')
  expect(
    within(
      within(slot).getByRole('status', {
        name: 'Sæki heildarfjölda eyðublaða',
      }),
    ).getByTestId('loading-dots'),
  ).toBeTruthy()
  expect(slot.firstElementChild?.getAttribute('aria-hidden')).toBe('true')

  rerender(<FormsWithContext forms={forms} isAdmin />)

  expect(selection.previousElementSibling).toBe(slot)
  expect(within(slot).queryByRole('status')).toBeNull()
  expect(slot.firstElementChild?.getAttribute('aria-hidden')).toBe('false')
  expect(within(slot).getByText('12')).toBeTruthy()
})

it('shows zero counts for an empty organization and updates when forms change', () => {
  const { rerender } = render(<FormsWithContext forms={[]} />)
  expectCountsBelowSearch([0, 0, 0])

  rerender(<FormsWithContext forms={makeForms([FormStatus.IN_DEVELOPMENT])} />)
  expectCountsBelowSearch([0, 1, 0])

  rerender(<FormsWithContext forms={[]} />)
  expectCountsBelowSearch([0, 0, 0])
})

it.each([
  ['Útgefið', [1, 3, 2, 5, 0, 4]],
  ['Í vinnslu', [2, 5, 1, 3, 0, 4]],
  ['Útgefið í vinnslu', [0, 4, 2, 5, 1, 3]],
])('moves %s forms first without hiding other statuses', (label, order) => {
  render(
    <FormsWithContext
      forms={makeForms([
        FormStatus.PUBLISHED_BEING_CHANGED,
        FormStatus.PUBLISHED,
        FormStatus.IN_DEVELOPMENT,
        FormStatus.PUBLISHED,
        FormStatus.PUBLISHED_BEING_CHANGED,
        FormStatus.IN_DEVELOPMENT,
      ])}
    />,
  )

  fireEvent.click(screen.getByRole('button', { name: label }))

  expect(
    screen.getAllByTestId('form-row').map((row) => row.textContent),
  ).toEqual(order.map((index) => `Form ${index}`))
  expect(
    screen.getByRole('button', { name: label, pressed: true }),
  ).toBeTruthy()
  expectCountsBelowSearch([2, 2, 2])
})

it('replaces the selected status priority and resets it when sorting by a column', () => {
  render(
    <FormsWithContext
      forms={makeForms([FormStatus.IN_DEVELOPMENT, FormStatus.PUBLISHED])}
    />,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Útgefið' }))
  expect(screen.getAllByTestId('form-row')[0].textContent).toBe('Form 1')

  fireEvent.click(screen.getByRole('button', { name: 'Í vinnslu' }))
  expect(screen.getAllByTestId('form-row')[0].textContent).toBe('Form 0')
  expect(
    screen.getByRole('button', { name: 'Útgefið', pressed: false }),
  ).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Sort by name' }))
  expect(
    screen.getByRole('button', { name: 'Í vinnslu', pressed: false }),
  ).toBeTruthy()
  expect(
    screen.getAllByTestId('form-row').map((row) => row.textContent),
  ).toEqual(['Form 0', 'Form 1'])
})

it('preserves search filters and keeps forms visible when a status has no matches', () => {
  render(
    <FormsWithContext
      forms={makeForms([FormStatus.IN_DEVELOPMENT, FormStatus.PUBLISHED])}
    />,
  )
  fireEvent.change(screen.getByPlaceholderText('Sía eftir leitarorði'), {
    target: { value: 'form 1' },
  })

  fireEvent.click(screen.getByRole('button', { name: 'Í vinnslu' }))
  expect(
    screen.getAllByTestId('form-row').map((row) => row.textContent),
  ).toEqual(['Form 1'])

  fireEvent.change(screen.getByPlaceholderText('Sía eftir leitarorði'), {
    target: { value: '' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Útgefið í vinnslu' }))
  expect(
    screen.getAllByTestId('form-row').map((row) => row.textContent),
  ).toEqual(['Form 0', 'Form 1'])
  expectCountsBelowSearch([1, 1, 0])
})
