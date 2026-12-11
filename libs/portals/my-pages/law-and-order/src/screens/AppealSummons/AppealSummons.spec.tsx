import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import {
  LawAndOrderAppealSummonsChoice,
  LawAndOrderAppealSummonsRole,
} from '@island.is/api/schema'
import { fireEvent, render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LawAndOrderPaths } from '../../lib/paths'
import AppealSummons from './AppealSummons'
import { GetAppealSummonsDocument } from './AppealSummons.generated'

type Descriptor = { defaultMessage?: string; id: string } | string
const format = (descriptor: Descriptor) =>
  typeof descriptor === 'string'
    ? descriptor
    : descriptor.defaultMessage ?? descriptor.id

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ lang: 'is', formatMessage: format }),
  useNamespaces: jest.fn(),
}))

jest.mock('@island.is/portals/my-pages/core', () => ({
  DOMSMALARADUNEYTID_SLUG: 'domsmalaraduneytid',
  m: {
    appealSummons: {
      id: 'service.portal:appeal-summons',
      defaultMessage: 'Áfrýjunarstefna',
    },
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
  LinkResolver: ({ children }: { children: ReactNode }) => (
    <div data-testid="link-resolver">{children}</div>
  ),
  Modal: ({ children }: { children: ReactNode }) => (
    <div data-testid="modal">{children}</div>
  ),
  InfoLine: ({
    label,
    content,
    button,
  }: {
    label: Descriptor
    content: string
    button: { action: () => void; disabled?: boolean; tooltip?: string }
  }) => (
    <div data-testid="chosen-line">
      <span>{format(label)}</span>
      <span>{content}</span>
      <button
        type="button"
        disabled={button.disabled}
        title={button.tooltip}
        onClick={button.action}
      >
        Breyta
      </button>
    </div>
  ),
}))

jest.mock('../../components/VerdictInfoLines/VerdictInfoLines', () => ({
  __esModule: true,
  default: () => <div data-testid="info-lines" />,
}))

jest.mock('../../components/AppealSummonsChoices/AppealSummonsChoices', () => ({
  __esModule: true,
  default: ({
    role,
    choice,
    popUp,
  }: {
    role: string
    choice: string
    popUp?: unknown
  }) => (
    <div data-testid={popUp ? 'choices-pop-up' : 'choices'}>
      {role}:{choice}
    </div>
  ),
}))

const summons = (overrides: Record<string, unknown> = {}) => ({
  __typename: 'LawAndOrderAppealSummons',
  cacheId: 'case-1-is',
  caseId: 'case-1',
  role: LawAndOrderAppealSummonsRole.DEFENDANT,
  hasBeenServed: true,
  hasChosen: false,
  choice: null,
  chosenLawyer: null,
  canEditChoice: true,
  courtContactInfo: 'Hafið samband við Landsrétt',
  confirmation: 'Staðfesting á móttöku hefur verið send',
  description: 'Ríkissaksóknari, Suðurlandsbraut 4, Reykjavík',
  information: 'Málið verður tekið til meðferðar fyrir Landsrétti',
  groups: [
    {
      __typename: 'LawAndOrderGroup',
      label: 'Málsnúmer S-58/2025',
      items: [],
    },
  ],
  ...overrides,
})

const summonsMock = (overrides?: Record<string, unknown>): MockedResponse => ({
  request: {
    query: GetAppealSummonsDocument,
    variables: { input: { caseId: 'case-1' }, locale: 'is' },
  },
  result: { data: { lawAndOrderAppealSummons: summons(overrides) } },
})

const renderScreen = (mock: MockedResponse) =>
  render(
    <MockedProvider mocks={[mock]}>
      <MemoryRouter
        initialEntries={[
          LawAndOrderPaths.AppealSummonsDetail.replace(':id', 'case-1'),
        ]}
      >
        <Routes>
          <Route
            path={LawAndOrderPaths.AppealSummonsDetail}
            element={<AppealSummons />}
          />
          <Route
            path={LawAndOrderPaths.CourtCaseDetail}
            element={<p>court case detail</p>}
          />
        </Routes>
      </MemoryRouter>
    </MockedProvider>,
  )

describe('AppealSummons', () => {
  it('shows the summons and the choices before the user has chosen', async () => {
    renderScreen(summonsMock())

    expect((await screen.findByTestId('choices')).textContent).toBe(
      `${LawAndOrderAppealSummonsRole.DEFENDANT}:`,
    )
    expect(screen.getByText('Áfrýjunarstefna')).toBeTruthy()
    expect(
      screen.getByText('Staðfesting á móttöku hefur verið send'),
    ).toBeTruthy()
    expect(
      screen.getByText('Málið verður tekið til meðferðar fyrir Landsrétti'),
    ).toBeTruthy()
    expect(screen.queryByTestId('chosen-line')).toBeNull()
  })

  it('shows the chosen lawyer with a disabled change button when the choice is locked', async () => {
    renderScreen(
      summonsMock({
        hasChosen: true,
        choice: LawAndOrderAppealSummonsChoice.CHOOSE,
        chosenLawyer: 'Eva Dóra Kolbrúnardóttir',
        canEditChoice: false,
      }),
    )

    const line = await screen.findByTestId('chosen-line')
    expect(line.textContent).toContain('Val á verjanda')
    expect(line.textContent).toContain('Eva Dóra Kolbrúnardóttir')

    const change = screen.getByRole('button', { name: 'Breyta' })
    expect((change as HTMLButtonElement).disabled).toBe(true)
    expect(change.getAttribute('title')).toBe('Hafið samband við Landsrétt')
    expect(screen.queryByTestId('choices')).toBeNull()
  })

  it('shows the court contact info instead of the choices when the court has confirmed counsel without a choice', async () => {
    renderScreen(summonsMock({ hasChosen: false, canEditChoice: false }))

    expect(await screen.findByText('Hafið samband við Landsrétt')).toBeTruthy()
    expect(screen.queryByTestId('choices')).toBeNull()
    expect(screen.queryByTestId('chosen-line')).toBeNull()
  })

  it('opens the choices in a pop up with the current choice when changing', async () => {
    renderScreen(
      summonsMock({
        role: LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT,
        hasChosen: true,
        choice: LawAndOrderAppealSummonsChoice.WAIVE,
        chosenLawyer: 'Ég óska ekki eftir réttargæslumanni',
        canEditChoice: true,
      }),
    )

    const line = await screen.findByTestId('chosen-line')
    expect(line.textContent).toContain('Val á réttargæslumanni')

    fireEvent.click(screen.getByRole('button', { name: 'Breyta' }))

    expect(screen.getByTestId('choices-pop-up').textContent).toBe(
      `${LawAndOrderAppealSummonsRole.CIVIL_CLAIMANT}:${LawAndOrderAppealSummonsChoice.WAIVE}`,
    )
  })

  it('redirects to the court case when the summons has not been served', async () => {
    renderScreen(summonsMock({ hasBeenServed: false }))

    expect(await screen.findByText('court case detail')).toBeTruthy()
  })
})
