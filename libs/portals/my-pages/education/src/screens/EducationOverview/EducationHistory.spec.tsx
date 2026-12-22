/**
 * @jest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react'
import { ElementType, ReactNode } from 'react'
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

jest.mock('./EducationHistoryCard.css', () => ({}))

jest.mock('@island.is/island-ui/core', () => {
  const Passthrough = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  )
  return {
    Box: ({
      children,
      component: Component = 'div',
      id,
      role,
      'aria-labelledby': labelledBy,
      'aria-busy': busy,
    }: {
      children?: ReactNode
      component?: ElementType
      id?: string
      role?: string
      'aria-labelledby'?: string
      'aria-busy'?: boolean
    }) => (
      <Component
        id={id}
        role={role}
        aria-labelledby={labelledBy}
        aria-busy={busy}
      >
        {children}
      </Component>
    ),
    Text: ({
      children,
      id,
      as: Component = 'p',
    }: {
      children?: ReactNode
      id?: string
      as?: ElementType
    }) => <Component id={id}>{children}</Component>,
    VisuallyHidden: ({ children }: { children?: ReactNode }) => (
      <span>{children}</span>
    ),
    GridContainer: Passthrough,
    GridRow: Passthrough,
    GridColumn: Passthrough,
    Icon: () => null,
    Tag: ({ children }: { children?: ReactNode }) => (
      <span data-testid="tag">{children}</span>
    ),
    AlertMessage: ({ title, message }: { title: string; message: string }) => (
      <div role="alert">
        <p>{title}</p>
        <p>{message}</p>
      </div>
    ),
  }
})

jest.mock('@island.is/portals/my-pages/core', () => ({
  formatDate: (date?: string) => (date ? `date(${date})` : ''),
  LinkResolver: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  LinkButton: ({ to, text }: { to: string; text: string }) => (
    <a href={to}>{text}</a>
  ),
  m: {
    educationGrunnskoli: { defaultMessage: 'Grunnskóli' },
    educationFramhskoli: { defaultMessage: 'Framhaldsskóli' },
    educationHaskoli: { defaultMessage: 'Háskóli' },
    couldNotFetchAllItems: { defaultMessage: 'Ekki tókst að sækja allt' },
    couldNotFetchAllItemsDetail: { defaultMessage: 'Ekki náðist í: {arg}' },
  },
  InfoCardGrid: ({
    cards,
    empty,
  }: {
    cards: Array<{
      title: string
      to?: string
      loading?: boolean
      error?: boolean
    }>
    empty?: { title: string }
  }) =>
    cards.length === 0 ? (
      <p>{empty?.title}</p>
    ) : (
      <div>
        {cards.map((card) => (
          <div key={card.title} data-testid="state-card" data-to={card.to}>
            {card.loading && <span>loading</span>}
            {card.error && <span>error</span>}
          </div>
        ))}
      </div>
    ),
}))

const item = (
  overrides: Partial<EducationHistoryItem> &
    Pick<EducationHistoryItem, 'level'>,
): EducationHistoryItem => ({
  id: `${overrides.level}-1`,
  title: 'Title',
  to: '/somewhere',
  ...overrides,
})

const emptyState = (): EducationHistoryState => ({
  primarySchool: { items: [], loading: false },
  secondarySchool: { items: [], loading: false },
  university: { items: [], loading: false, failedInstitutions: [] },
})

const fullState = (): EducationHistoryState => ({
  primarySchool: {
    loading: false,
    items: [
      item({
        level: 'primarySchool',
        title: 'Samræmd könnunarpróf',
        to: EducationPaths.EducationPrimarySchool,
        institution: 'Menntamálastofnun',
        period: '2019 - 2022',
      }),
    ],
  },
  secondarySchool: {
    loading: false,
    items: [
      item({
        level: 'secondarySchool',
        title: 'Sveinspróf í rafvirkjun',
        to: '/menntun/framhaldsskoli/utskrift/102',
        institution: 'Tækniskólinn',
        date: '2019-06-14',
      }),
    ],
  },
  university: {
    loading: false,
    failedInstitutions: [],
    items: [
      item({
        level: 'university',
        title: 'M.Ed. – Grunnskólakennarafræði',
        to: '/menntun/haskoli/brautskraning/unak/2',
        institution: 'Háskólinn á Akureyri',
        unit: 'Hug- og félagsvísindasvið · Kennaradeild',
        date: '2024-06-15',
        tag: 'Framhaldsstig',
      }),
      item({
        level: 'university',
        id: 'university-2',
        title: 'BA – Lögfræði',
        to: '/menntun/haskoli/brautskraning/hi/4',
        institution: 'Háskóli Íslands',
        logoUrl: 'https://images.example/hi.png',
      }),
    ],
  },
})

const levelSection = (name: string) => screen.getByRole('region', { name })
const cardFor = (title: string) => {
  const link = screen.getByRole('heading', { name: title }).closest('a')
  if (!link) throw new Error(`No card titled ${title}`)
  return link
}

describe('EducationHistory', () => {
  it('renders a labelled section with one section per school level, newest level first', () => {
    render(<EducationHistory history={fullState()} />)

    const heading = screen.getByRole('heading', { level: 2 })
    const section = screen.getByRole('region', { name: 'Námsferill' })
    expect(section.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(
      screen
        .getAllByRole('heading', { level: 3 })
        .map((element) => element.textContent),
    ).toEqual(['Háskóli', 'Framhaldsskóli', 'Grunnskóli'])
  })

  it('shows one linked card per item', () => {
    render(<EducationHistory history={fullState()} />)

    expect(
      within(levelSection('Háskóli')).getAllByRole('heading', { level: 4 }),
    ).toHaveLength(2)
    expect(cardFor('M.Ed. – Grunnskólakennarafræði').getAttribute('href')).toBe(
      '/menntun/haskoli/brautskraning/unak/2',
    )
    expect(cardFor('Sveinspróf í rafvirkjun').getAttribute('href')).toBe(
      '/menntun/framhaldsskoli/utskrift/102',
    )
    expect(cardFor('Samræmd könnunarpróf').getAttribute('href')).toBe(
      EducationPaths.EducationPrimarySchool,
    )
  })

  it('shows the institution, faculty, graduation date and level on a university card', () => {
    render(<EducationHistory history={fullState()} />)

    const card = within(cardFor('M.Ed. – Grunnskólakennarafræði'))
    expect(card.getByText('Háskólinn á Akureyri')).toBeTruthy()
    expect(
      card.getByText('Hug- og félagsvísindasvið · Kennaradeild'),
    ).toBeTruthy()
    expect(card.getByText('Brautskráning date(2024-06-15)')).toBeTruthy()
    expect(card.getByTestId('tag').textContent).toBe('Framhaldsstig')
  })

  it('shows the logo when there is one and initials otherwise', () => {
    render(<EducationHistory history={fullState()} />)

    const withLogo = cardFor('BA – Lögfræði')
    expect(withLogo.querySelector('img')?.getAttribute('src')).toBe(
      'https://images.example/hi.png',
    )
    const withoutLogo = cardFor('M.Ed. – Grunnskólakennarafræði')
    expect(withoutLogo.querySelector('img')).toBeNull()
    expect(within(withoutLogo).getByText('HA')).toBeTruthy()
    expect(
      within(cardFor('Sveinspróf í rafvirkjun')).getByText('T'),
    ).toBeTruthy()
  })

  it('shows the primary school note and the exam period without a logo', () => {
    render(<EducationHistory history={fullState()} />)

    const primary = within(levelSection('Grunnskóli'))
    expect(
      primary.getByText(
        'Hér birtast aðeins niðurstöður samræmdra könnunarprófa.',
      ),
    ).toBeTruthy()
    const card = cardFor('Samræmd könnunarpróf')
    expect(
      within(card).getByText('Menntamálastofnun · 2019 - 2022'),
    ).toBeTruthy()
    expect(card.querySelector('img')).toBeNull()
  })

  it('links each level with items to all of its items', () => {
    render(<EducationHistory history={fullState()} />)

    expect(
      within(levelSection('Háskóli'))
        .getByRole('link', { name: 'Allt háskólanám' })
        .getAttribute('href'),
    ).toBe(EducationPaths.EducationHaskoliGraduation)
    expect(
      within(levelSection('Framhaldsskóli'))
        .getByRole('link', { name: 'Öll prófskírteini' })
        .getAttribute('href'),
    ).toBe(EducationPaths.EducationFramhskoliGraduationOverview)
    expect(
      within(levelSection('Grunnskóli')).getAllByRole('link'),
    ).toHaveLength(1)
  })

  it('shows at most four cards per level', () => {
    const history = emptyState()
    history.university.items = Array.from({ length: 6 }, (_, index) =>
      item({ level: 'university', id: `u-${index}`, title: `Gráða ${index}` }),
    )

    render(<EducationHistory history={history} />)

    expect(
      within(levelSection('Háskóli')).getAllByRole('heading', { level: 4 }),
    ).toHaveLength(4)
  })

  it('leaves out levels without items', () => {
    const history = emptyState()
    history.secondarySchool = fullState().secondarySchool

    render(<EducationHistory history={history} />)

    expect(
      screen
        .getAllByRole('heading', { level: 3 })
        .map((element) => element.textContent),
    ).toEqual(['Framhaldsskóli'])
  })

  it('shows the empty message when no level has items', () => {
    render(<EducationHistory history={emptyState()} />)

    expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0)
    expect(
      screen.getByText('Engar upplýsingar um námsferil fundust.'),
    ).toBeTruthy()
  })

  it('shows a loading card for a loading level and announces it', () => {
    const history = fullState()
    history.university = {
      items: [],
      loading: true,
      failedInstitutions: [],
    }

    render(<EducationHistory history={history} />)

    const university = within(levelSection('Háskóli'))
    expect(university.getByText('loading')).toBeTruthy()
    expect(university.queryByRole('link')).toBeNull()
    expect(within(levelSection('Grunnskóli')).queryByText('loading')).toBeNull()
    expect(
      screen
        .getByRole('region', { name: 'Námsferill' })
        .getAttribute('aria-busy'),
    ).toBe('true')
    expect(
      within(screen.getByRole('status')).getByText(
        'Sæki upplýsingar um námsferil',
      ),
    ).toBeTruthy()
  })

  it('is not busy and announces nothing once everything has loaded', () => {
    render(<EducationHistory history={fullState()} />)

    expect(
      screen
        .getByRole('region', { name: 'Námsferill' })
        .getAttribute('aria-busy'),
    ).toBe('false')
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

    const secondary = within(levelSection('Framhaldsskóli'))
    expect(secondary.getByText('error')).toBeTruthy()
    expect(secondary.getByTestId('state-card').dataset.to).toBe(
      EducationPaths.EducationFramhskoliGraduationOverview,
    )
    expect(secondary.queryByRole('link')).toBeNull()
    expect(cardFor('Samræmd könnunarpróf')).toBeTruthy()
  })

  it('warns about universities that could not be reached', () => {
    const history = fullState()
    history.university.failedInstitutions = [
      'Háskólinn á Hólum',
      'Háskólinn á Bifröst',
    ]

    render(<EducationHistory history={history} />)

    const alert = within(levelSection('Háskóli')).getByRole('alert')
    expect(
      within(alert).getByText(
        'Ekki náðist í: Háskólinn á Hólum, Háskólinn á Bifröst',
      ),
    ).toBeTruthy()
  })

  it('shows the university warning without university cards', () => {
    const history = emptyState()
    history.university.failedInstitutions = ['Háskóli Íslands']

    render(<EducationHistory history={history} />)

    const university = within(levelSection('Háskóli'))
    expect(university.getByRole('alert')).toBeTruthy()
    expect(university.queryByRole('link')).toBeNull()
    expect(
      screen.queryByText('Engar upplýsingar um námsferil fundust.'),
    ).toBeNull()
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
