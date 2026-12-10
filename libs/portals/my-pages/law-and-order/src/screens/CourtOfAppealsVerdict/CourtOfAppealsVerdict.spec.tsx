import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import {
  LawAndOrderAppealDecision,
  LawAndOrderItemType,
} from '@island.is/api/schema'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LawAndOrderPaths } from '../../lib/paths'
import CourtOfAppealsVerdict from './CourtOfAppealsVerdict'
import {
  GetCourtOfAppealsVerdictDocument,
  SubmitCourtOfAppealsVerdictAppealDecisionDocument,
} from './CourtOfAppealsVerdict.generated'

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
  Modal: ({ children }: { children: ReactNode }) => (
    <div data-testid="modal">{children}</div>
  ),
  LinkResolver: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  InfoLine: ({
    label,
    content,
    button,
  }: {
    label: Descriptor
    content: string
    button: { action: () => void }
  }) => (
    <div data-testid="decision-line">
      <span>{format(label)}</span>
      <span>{content}</span>
      <button type="button" onClick={button.action}>
        Breyta
      </button>
    </div>
  ),
}))

jest.mock('../../components/VerdictInfoLines/VerdictInfoLines', () => ({
  __esModule: true,
  default: ({
    appealDecision,
    extraInfoLine,
    onFormSubmit,
  }: {
    appealDecision?: string
    extraInfoLine?: ReactNode
    onFormSubmit: (values: Record<string, unknown>) => Promise<boolean>
  }) => (
    <div>
      <p data-testid="form-decision">{appealDecision ?? 'none'}</p>
      <button
        type="button"
        onClick={() => onFormSubmit({ 'Afstaða til dóms': 'ACCEPT' })}
      >
        submit-accept
      </button>
      {extraInfoLine}
    </div>
  ),
}))

jest.mock('../../components/VerdictInfoLines/AppealForm', () => ({
  AppealForm: ({ appealDecision }: { appealDecision?: string }) => (
    <p data-testid="pop-up-form">{appealDecision}</p>
  ),
}))

const verdict = (overrides: Record<string, unknown> = {}) => ({
  __typename: 'LawAndOrderVerdict',
  cacheId: 'case-1-is',
  caseId: 'case-1',
  title: 'Niðurstaða dóms',
  subtitle: '555/2026',
  appealDecision: LawAndOrderAppealDecision.NO_ANSWER,
  canAppeal: true,
  groups: [
    {
      __typename: 'LawAndOrderGroup',
      label: 'Afstaða til dóms',
      items: [
        {
          __typename: 'LawAndOrderSubpoenaItem',
          label: 'Ég uni dómi',
          value: LawAndOrderAppealDecision.ACCEPT,
          link: null,
          linkType: null,
          type: LawAndOrderItemType.RadioButton,
          action: null,
        },
      ],
    },
  ],
  ...overrides,
})

const verdictMock = (overrides?: Record<string, unknown>): MockedResponse => ({
  request: {
    query: GetCourtOfAppealsVerdictDocument,
    variables: { input: { caseId: 'case-1' }, locale: 'is' },
  },
  result: { data: { lawAndOrderCourtOfAppealsVerdict: verdict(overrides) } },
})

const renderScreen = (mocks: MockedResponse[]) =>
  render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter
        initialEntries={[
          LawAndOrderPaths.CourtOfAppealsVerdictDetail.replace(':id', 'case-1'),
        ]}
      >
        <Routes>
          <Route
            path={LawAndOrderPaths.CourtOfAppealsVerdictDetail}
            element={<CourtOfAppealsVerdict />}
          />
        </Routes>
      </MemoryRouter>
    </MockedProvider>,
  )

describe('CourtOfAppealsVerdict', () => {
  it('shows the no data message when there is no verdict', async () => {
    renderScreen([
      {
        request: {
          query: GetCourtOfAppealsVerdictDocument,
          variables: { input: { caseId: 'case-1' }, locale: 'is' },
        },
        result: { data: { lawAndOrderCourtOfAppealsVerdict: null } },
      },
    ])

    expect(await screen.findByText('no-data')).toBeTruthy()
    expect(screen.queryByTestId('form-decision')).toBeNull()
    expect(screen.queryByText('Til baka í dómsmál')).toBeNull()
  })

  it('links back to the court case', async () => {
    renderScreen([verdictMock()])

    const backLink = await screen.findByText('Til baka í dómsmál')

    expect(backLink.closest('a')?.getAttribute('href')).toBe(
      LawAndOrderPaths.CourtCaseDetail.replace(':id', 'case-1'),
    )
  })

  it('does not show the no data message when there is a verdict', async () => {
    renderScreen([verdictMock()])

    await screen.findByTestId('form-decision')

    expect(screen.queryByText('no-data')).toBeNull()
  })

  it('shows the form without a decision line when the user has not answered', async () => {
    renderScreen([verdictMock()])

    expect((await screen.findByTestId('form-decision')).textContent).toBe(
      LawAndOrderAppealDecision.NO_ANSWER,
    )
    expect(screen.getByText('Niðurstaða dóms')).toBeTruthy()
    expect(screen.queryByTestId('decision-line')).toBeNull()
  })

  it('shows the decision and opens the form in a pop up when changing', async () => {
    renderScreen([
      verdictMock({ appealDecision: LawAndOrderAppealDecision.POSTPONE }),
    ])

    const line = await screen.findByTestId('decision-line')
    expect(line.textContent).toContain('Afstaða til dóms')
    expect(line.textContent).toContain('Ég tek áfrýjunarfrest')

    fireEvent.click(screen.getByRole('button', { name: 'Breyta' }))

    expect(screen.getByTestId('pop-up-form').textContent).toBe(
      LawAndOrderAppealDecision.POSTPONE,
    )
  })

  it('does not offer the form when the verdict cannot be appealed', async () => {
    renderScreen([verdictMock({ canAppeal: false })])

    expect((await screen.findByTestId('form-decision')).textContent).toBe(
      'none',
    )
  })

  it('submits the chosen decision', async () => {
    const result = jest.fn(() => ({
      data: {
        lawAndOrderCourtOfAppealsVerdictPost: {
          __typename: 'LawAndOrderVerdict',
          cacheId: 'case-1-is',
          caseId: 'case-1',
          canAppeal: true,
          appealDecision: LawAndOrderAppealDecision.ACCEPT,
        },
      },
    }))
    renderScreen([
      verdictMock(),
      verdictMock({ appealDecision: LawAndOrderAppealDecision.ACCEPT }),
      {
        request: {
          query: SubmitCourtOfAppealsVerdictAppealDecisionDocument,
          variables: {
            input: {
              caseId: 'case-1',
              choice: LawAndOrderAppealDecision.ACCEPT,
            },
            locale: 'is',
          },
        },
        result,
      },
    ])

    fireEvent.click(
      await screen.findByRole('button', { name: 'submit-accept' }),
    )

    await waitFor(() => expect(result).toHaveBeenCalledTimes(1))
    expect((await screen.findByTestId('decision-line')).textContent).toContain(
      'Ég uni dómi',
    )
  })

  it('refetches the verdict after a successful submission', async () => {
    const verdictResult = jest
      .fn()
      .mockReturnValueOnce({
        data: { lawAndOrderCourtOfAppealsVerdict: verdict() },
      })
      .mockReturnValueOnce({
        data: {
          lawAndOrderCourtOfAppealsVerdict: verdict({
            appealDecision: LawAndOrderAppealDecision.ACCEPT,
          }),
        },
      })
    const verdictRequest = {
      query: GetCourtOfAppealsVerdictDocument,
      variables: { input: { caseId: 'case-1' }, locale: 'is' },
    }
    renderScreen([
      { request: verdictRequest, result: verdictResult },
      { request: verdictRequest, result: verdictResult },
      {
        request: {
          query: SubmitCourtOfAppealsVerdictAppealDecisionDocument,
          variables: {
            input: {
              caseId: 'case-1',
              choice: LawAndOrderAppealDecision.ACCEPT,
            },
            locale: 'is',
          },
        },
        result: {
          data: {
            lawAndOrderCourtOfAppealsVerdictPost: {
              __typename: 'LawAndOrderVerdict',
              cacheId: 'case-1-is',
              caseId: 'case-1',
              canAppeal: true,
              appealDecision: LawAndOrderAppealDecision.ACCEPT,
            },
          },
        },
      },
    ])

    fireEvent.click(
      await screen.findByRole('button', { name: 'submit-accept' }),
    )

    await waitFor(() => expect(verdictResult).toHaveBeenCalledTimes(2))
  })
})
