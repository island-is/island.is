import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import { render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LawAndOrderPaths } from '../../lib/paths'
import CourtCaseDetail from './CourtCaseDetail'
import { GetCourtCaseDocument } from './CourtCaseDetail.generated'

type Descriptor = { defaultMessage?: string; id: string } | string
const format = (descriptor: Descriptor) =>
  typeof descriptor === 'string'
    ? descriptor
    : descriptor.defaultMessage ?? descriptor.id

const mockUseFeatureFlag = jest.fn()

jest.mock('@island.is/react/feature-flags', () => ({
  Features: {
    isLawAndOrderCourtOfAppealsEnabled: 'isLawAndOrderCourtOfAppealsEnabled',
  },
  useFeatureFlag: (...args: unknown[]) => mockUseFeatureFlag(...args),
}))

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ lang: 'is', formatMessage: format }),
  useNamespaces: jest.fn(),
}))

jest.mock('@island.is/portals/my-pages/core', () => ({
  DOMSMALARADUNEYTID_SLUG: 'domsmalaraduneytid',
  m: {
    domsmalaraduneytidTooltip: { id: 'tooltip' },
    noData: { id: 'no-data' },
    noDataFoundDetail: { id: 'no-data-detail' },
  },
  IntroWrapper: ({
    title,
    children,
  }: {
    title: string
    children: ReactNode
  }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
  LinkButton: ({ to, text }: { to: string; text: string }) => (
    <a href={to}>{text}</a>
  ),
}))

jest.mock('../../components/VerdictInfoLines/VerdictInfoLines', () => ({
  __esModule: true,
  default: () => <div data-testid="info-lines" />,
}))

const courtCaseMock = ({
  hasAppealSummons = true,
  hasAppealSummonsBeenServed = true,
  hasAppealVerdict = false,
  hasAppealVerdictBeenServed = false,
}: {
  hasAppealSummons?: boolean
  hasAppealSummonsBeenServed?: boolean
  hasAppealVerdict?: boolean
  hasAppealVerdictBeenServed?: boolean
} = {}): MockedResponse => ({
  request: {
    query: GetCourtCaseDocument,
    variables: { input: { id: 'case-1' }, locale: 'is' },
  },
  result: {
    data: {
      lawAndOrderCourtCaseDetail: {
        __typename: 'LawAndOrderCourtCase',
        texts: null,
        data: {
          __typename: 'LawAndOrderCourtCaseData',
          cacheId: 'case-1is',
          id: 'case-1',
          hasSubpoenaBeenServed: true,
          hasVerdictBeenServed: false,
          hasVerdict: false,
          hasAppealSummons,
          hasAppealSummonsBeenServed,
          hasAppealVerdict,
          hasAppealVerdictBeenServed,
          caseNumberTitle: 'S-1/2026',
          groups: [],
        },
      },
    },
  },
})

const renderPage = (mock: MockedResponse = courtCaseMock()) =>
  render(
    <MockedProvider mocks={[mock]}>
      <MemoryRouter initialEntries={['/log-og-reglur/domsmal/case-1']}>
        <Routes>
          <Route
            path={LawAndOrderPaths.CourtCaseDetail}
            element={<CourtCaseDetail />}
          />
        </Routes>
      </MemoryRouter>
    </MockedProvider>,
  )

describe('CourtCaseDetail', () => {
  beforeEach(() => {
    mockUseFeatureFlag.mockReturnValue({ value: true, loading: false })
  })

  it('links to the appeal summons when it has been served and the flag is on', async () => {
    renderPage()

    const link = await screen.findByRole('link', {
      name: 'Sjá áfrýjunarstefnu',
    })

    expect(link.getAttribute('href')).toBe(
      '/log-og-reglur/domsmal/case-1/afryjunarstefna',
    )
    expect(mockUseFeatureFlag).toHaveBeenCalledWith(
      'isLawAndOrderCourtOfAppealsEnabled',
      false,
    )
  })

  it('keeps the subpoena button as before', async () => {
    renderPage()

    expect(
      await screen.findByRole('link', { name: 'Sjá fyrirkall' }),
    ).toBeTruthy()
  })

  it('hides the appeal summons button when the flag is off', async () => {
    mockUseFeatureFlag.mockReturnValue({ value: false, loading: false })
    renderPage()

    await screen.findByRole('link', { name: 'Sjá fyrirkall' })

    expect(
      screen.queryByRole('link', { name: 'Sjá áfrýjunarstefnu' }),
    ).toBeNull()
  })

  it('links to the mailbox when the appeal summons has not been served', async () => {
    renderPage(courtCaseMock({ hasAppealSummonsBeenServed: false }))

    const link = await screen.findByRole('link', {
      name: 'Sjá áfrýjunarstefnu í pósthólfi',
    })

    expect(link.getAttribute('href')).toBe('/postholf')
    expect(
      screen.queryByRole('link', { name: 'Sjá áfrýjunarstefnu' }),
    ).toBeNull()
  })

  it('hides the appeal summons button when there is no appeal summons', async () => {
    renderPage(
      courtCaseMock({
        hasAppealSummons: false,
        hasAppealSummonsBeenServed: false,
      }),
    )

    await screen.findByRole('link', { name: 'Sjá fyrirkall' })

    expect(
      screen.queryByRole('link', { name: 'Sjá áfrýjunarstefnu' }),
    ).toBeNull()
    expect(
      screen.queryByRole('link', { name: 'Sjá áfrýjunarstefnu í pósthólfi' }),
    ).toBeNull()
  })

  it('links to the Court of Appeals verdict when it has been served', async () => {
    renderPage(
      courtCaseMock({
        hasAppealVerdict: true,
        hasAppealVerdictBeenServed: true,
      }),
    )

    const link = await screen.findByRole('link', {
      name: 'Niðurstaða Landsréttar',
    })

    expect(link.getAttribute('href')).toBe(
      '/log-og-reglur/domsmal/case-1/nidurstada-landsrettar',
    )
  })

  it('links to the mailbox when the Court of Appeals verdict has not been served', async () => {
    renderPage(courtCaseMock({ hasAppealVerdict: true }))

    const link = await screen.findByRole('link', {
      name: 'Sjá dóm Landsréttar í pósthólfi',
    })

    expect(link.getAttribute('href')).toBe('/postholf')
  })

  it('hides the Court of Appeals verdict button when there is no verdict', async () => {
    renderPage()

    await screen.findByRole('link', { name: 'Sjá fyrirkall' })

    expect(
      screen.queryByRole('link', { name: 'Niðurstaða Landsréttar' }),
    ).toBeNull()
    expect(
      screen.queryByRole('link', { name: 'Sjá dóm Landsréttar í pósthólfi' }),
    ).toBeNull()
  })

  it('hides the Court of Appeals verdict button when the flag is off', async () => {
    mockUseFeatureFlag.mockReturnValue({ value: false, loading: false })
    renderPage(
      courtCaseMock({
        hasAppealVerdict: true,
        hasAppealVerdictBeenServed: true,
      }),
    )

    await screen.findByRole('link', { name: 'Sjá fyrirkall' })

    expect(
      screen.queryByRole('link', { name: 'Niðurstaða Landsréttar' }),
    ).toBeNull()
  })
})
