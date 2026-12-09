/**
 * @jest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react'
import { ReactNode } from 'react'
import { EducationPaths } from '../../lib/paths'
import { EducationHistory } from './EducationHistory'
import {
  EducationHistoryItem,
  EducationHistoryState,
} from './educationHistory.mapper'

type Message = { defaultMessage: string }
type Values = Record<string, string | number>

const format = (message: Message, values?: Values) =>
  message.defaultMessage.replace(/\{(\w+)\}/g, (_, key) =>
    String(values?.[key] ?? ''),
  )

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ formatMessage: format }),
}))

jest.mock('@island.is/island-ui/core', () => ({
  Box: ({
    children,
    component: Component = 'div',
    role,
    'aria-labelledby': labelledBy,
    'aria-busy': busy,
  }: {
    children?: ReactNode
    component?: 'div' | 'section'
    role?: string
    'aria-labelledby'?: string
    'aria-busy'?: boolean
  }) => (
    <Component role={role} aria-labelledby={labelledBy} aria-busy={busy}>
      {children}
    </Component>
  ),
  Text: ({ children, id }: { children?: ReactNode; id?: string }) => (
    <h2 id={id}>{children}</h2>
  ),
  VisuallyHidden: ({ children }: { children?: ReactNode }) => (
    <span>{children}</span>
  ),
  AlertMessage: ({ title, message }: { title: string; message: string }) => (
    <div role="alert">
      <p>{title}</p>
      <p>{message}</p>
    </div>
  ),
}))

jest.mock('@island.is/portals/my-pages/core', () => ({
  formatDate: (date?: string) => (date ? `date(${date})` : ''),
  m: {
    educationCareer: { defaultMessage: 'Námsferill' },
    educationGrunnskoli: { defaultMessage: 'Grunnskóli' },
    educationFramhskoli: { defaultMessage: 'Framhaldsskóli' },
    educationHaskoli: { defaultMessage: 'Háskóli' },
    vehiclesDrivingLessons: { defaultMessage: 'Ökunám' },
    couldNotFetchAllItems: { defaultMessage: 'Ekki tókst að sækja allt' },
    couldNotFetchAllItemsDetail: { defaultMessage: 'Ekki náðist í: {arg}' },
  },
  InfoCardGrid: ({
    cards,
    empty,
  }: {
    cards: Array<{
      title: string
      description?: string
      to?: string
      loading?: boolean
      error?: boolean
      tags?: Array<{ label: string }>
    }>
    empty?: { title: string }
  }) =>
    cards.length === 0 ? (
      <p>{empty?.title}</p>
    ) : (
      <ul>
        {cards.map((card) => (
          <li key={card.title} data-testid="card" data-to={card.to}>
            <span>{card.title}</span>
            {card.loading && <span>loading</span>}
            {card.error && <span>error</span>}
            {card.description && <p>{card.description}</p>}
            {card.tags?.map((tag) => (
              <span key={tag.label}>{tag.label}</span>
            ))}
          </li>
        ))}
      </ul>
    ),
}))

const item = (
  overrides: Partial<EducationHistoryItem> &
    Pick<EducationHistoryItem, 'level'>,
): EducationHistoryItem => ({
  id: `${overrides.level}-1`,
  title: 'Title',
  ...overrides,
})

const emptyState = (): EducationHistoryState => ({
  primarySchool: { items: [], loading: false },
  secondarySchool: { items: [], loading: false },
  university: { items: [], loading: false, failedInstitutions: [] },
  drivingSchool: { items: [], loading: false },
})

const fullState = (): EducationHistoryState => ({
  primarySchool: {
    loading: false,
    items: [
      item({
        level: 'primarySchool',
        title: 'Samræmd könnunarpróf',
        period: '2019 - 2022',
      }),
    ],
  },
  secondarySchool: {
    loading: false,
    items: [
      item({
        level: 'secondarySchool',
        title: 'Sveinspróf',
        institution: 'Tækniskólinn',
      }),
      item({
        level: 'secondarySchool',
        id: 'secondarySchool-2',
        title: 'Stúdentspróf',
        institution: 'Menntaskólinn í Reykjavík',
      }),
    ],
  },
  university: {
    loading: false,
    failedInstitutions: [],
    items: [
      item({
        level: 'university',
        title: 'M.Ed. Grunnskólakennarafræði',
        institution: 'Háskólinn á Akureyri',
      }),
    ],
  },
  drivingSchool: {
    loading: false,
    items: [
      item({
        level: 'drivingSchool',
        title: 'B',
        date: '2025-03-10',
        status: 'Í vinnslu',
      }),
    ],
  },
})

const cards = () => screen.queryAllByTestId('card')
const card = (title: string) => {
  const found = cards().find((element) =>
    within(element).queryByText(title, { exact: true }),
  )
  if (!found) throw new Error(`No card titled ${title}`)
  return found
}

describe('EducationHistory', () => {
  it('renders a labelled section with one card per school level, in order', () => {
    render(<EducationHistory history={fullState()} />)

    const heading = screen.getByRole('heading', { name: 'Námsferill' })
    const section = screen.getByRole('region', { name: 'Námsferill' })
    expect(section.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(
      cards().map((element) => element.querySelector('span')?.textContent),
    ).toEqual(['Grunnskóli', 'Framhaldsskóli', 'Háskóli', 'Ökunám'])
  })

  it('links each card to its school level page', () => {
    render(<EducationHistory history={fullState()} />)

    expect(card('Grunnskóli').dataset.to).toBe(
      EducationPaths.EducationPrimarySchool,
    )
    expect(card('Framhaldsskóli').dataset.to).toBe(
      EducationPaths.EducationFramhskoliGraduationOverview,
    )
    expect(card('Háskóli').dataset.to).toBe(
      EducationPaths.EducationHaskoliGraduation,
    )
    expect(card('Ökunám').dataset.to).toBe(
      EducationPaths.EducationDrivingLessons,
    )
  })

  it('describes each level from its first item', () => {
    render(<EducationHistory history={fullState()} />)

    expect(
      within(card('Grunnskóli')).getByText('Samræmd könnunarpróf, 2019 - 2022'),
    ).toBeTruthy()
    expect(
      within(card('Háskóli')).getByText(
        'M.Ed. Grunnskólakennarafræði, Háskólinn á Akureyri',
      ),
    ).toBeTruthy()
    expect(
      within(card('Ökunám')).getByText('Flokkur B, frá date(2025-03-10)'),
    ).toBeTruthy()
    expect(within(card('Ökunám')).getByText('Í vinnslu')).toBeTruthy()
  })

  it('counts the remaining items when a level has more than one', () => {
    render(<EducationHistory history={fullState()} />)

    expect(
      within(card('Framhaldsskóli')).getByText(
        'Sveinspróf, Tækniskólinn og 1 til viðbótar',
      ),
    ).toBeTruthy()
    expect(within(card('Háskóli')).queryByText(/til viðbótar/)).toBeNull()
  })

  it('leaves out levels without items', () => {
    const history = emptyState()
    history.secondarySchool = fullState().secondarySchool

    render(<EducationHistory history={history} />)

    expect(cards()).toHaveLength(1)
    expect(card('Framhaldsskóli')).toBeTruthy()
  })

  it('omits empty parts of a description and the status tag', () => {
    const history = emptyState()
    history.primarySchool.items = [
      item({ level: 'primarySchool', title: 'Samræmd könnunarpróf' }),
    ]
    history.drivingSchool.items = [
      item({ level: 'drivingSchool', title: 'BE' }),
    ]

    render(<EducationHistory history={history} />)

    expect(
      within(card('Grunnskóli')).getByText('Samræmd könnunarpróf'),
    ).toBeTruthy()
    expect(within(card('Ökunám')).getByText('Flokkur BE')).toBeTruthy()
    expect(within(card('Ökunám')).queryByText('Í vinnslu')).toBeNull()
  })

  it('shows the empty message when no level has items', () => {
    render(<EducationHistory history={emptyState()} />)

    expect(cards()).toHaveLength(0)
    expect(
      screen.getByText('Engar upplýsingar um námsferil fundust.'),
    ).toBeTruthy()
  })

  it('shows a loading card per loading level and announces it', () => {
    const history = fullState()
    history.university = {
      items: [],
      loading: true,
      failedInstitutions: [],
    }

    render(<EducationHistory history={history} />)

    expect(within(card('Háskóli')).getByText('loading')).toBeTruthy()
    expect(within(card('Grunnskóli')).queryByText('loading')).toBeNull()
    expect(screen.getByRole('region').getAttribute('aria-busy')).toBe('true')
    expect(
      within(screen.getByRole('status')).getByText(
        'Sæki upplýsingar um námsferil',
      ),
    ).toBeTruthy()
  })

  it('is not busy and announces nothing once everything has loaded', () => {
    render(<EducationHistory history={fullState()} />)

    expect(screen.getByRole('region').getAttribute('aria-busy')).toBe('false')
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('shows an error card for a failed level and keeps the others', () => {
    const history = fullState()
    history.secondarySchool = {
      items: [],
      loading: false,
      error: new Error('Inna failed'),
    }

    render(<EducationHistory history={history} />)

    expect(within(card('Framhaldsskóli')).getByText('error')).toBeTruthy()
    expect(card('Framhaldsskóli').dataset.to).toBe(
      EducationPaths.EducationFramhskoliGraduationOverview,
    )
    expect(cards()).toHaveLength(4)
  })

  it('warns about universities that could not be reached', () => {
    const history = fullState()
    history.university.failedInstitutions = [
      'Háskólinn á Hólum',
      'Háskólinn á Bifröst',
    ]

    render(<EducationHistory history={history} />)

    const alert = screen.getByRole('alert')
    expect(
      within(alert).getByText(
        'Ekki náðist í: Háskólinn á Hólum, Háskólinn á Bifröst',
      ),
    ).toBeTruthy()
  })

  it('shows the university warning without a university card', () => {
    const history = emptyState()
    history.university.failedInstitutions = ['Háskóli Íslands']

    render(<EducationHistory history={history} />)

    expect(screen.getByRole('alert')).toBeTruthy()
    expect(cards()).toHaveLength(0)
  })

  it('holds the university warning back while universities are loading', () => {
    const history = fullState()
    history.university = {
      items: [],
      loading: true,
      failedInstitutions: ['Háskólinn á Hólum'],
    }

    render(<EducationHistory history={history} />)

    expect(screen.queryByRole('alert')).toBeNull()
  })
})
