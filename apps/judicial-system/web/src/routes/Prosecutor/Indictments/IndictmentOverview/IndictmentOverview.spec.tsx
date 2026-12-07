import type { FC, PropsWithChildren } from 'react'
import { useState } from 'react'
import { MockedProvider } from '@apollo/client/testing'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { formatDate } from '@island.is/judicial-system/formatters'
import {
  Feature,
  getIndictmentAppealDeadline,
} from '@island.is/judicial-system/types'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import {
  FormContext,
  UserContext,
} from '@island.is/judicial-system-web/src/components'
import { FeatureContext } from '@island.is/judicial-system-web/src/components/FeatureProvider/FeatureProvider'
import type { User } from '@island.is/judicial-system-web/src/graphql/schema'
import {
  AppealCaseState,
  AppealCaseType,
  AppealCourtSessionType,
  AppealEventType,
  AppealVerdictReviewDecision,
  CaseIndictmentRulingDecision,
  CaseState,
  CaseType,
  IndictmentCaseReviewDecision,
  InstitutionType,
  UserRole,
  VerdictAppealDecision,
  VerdictServiceStatus,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  mockCase,
  mockCaseTableMembershipQuery,
  mockUser,
} from '@island.is/judicial-system-web/src/utils/mocks'
import {
  FormContextWrapper,
  IntlProviderWrapper,
} from '@island.is/judicial-system-web/src/utils/testHelpers'

import IndictmentOverview from './IndictmentOverview'

// A public prosecution reviewer assigned to the case so the review decision
// section is displayed.
const reviewerUser: User = {
  ...mockUser(UserRole.PROSECUTOR),
  id: 'reviewer_id',
  institution: {
    ...mockUser(UserRole.PROSECUTOR).institution,
    id: 'reviewer_institution_id',
    type: InstitutionType.PUBLIC_PROSECUTORS_OFFICE,
  },
}

const mockPush = jest.fn()

jest.mock('next/router', () => ({
  useRouter() {
    return {
      pathname: '',
      push: mockPush,
    }
  },
}))

// The radios only change the working case; confirming saves through
// updateDefendants. The state update is kept real so a click is visible to the
// page, the server call is recorded.
const mockUpdateDefendants = jest.fn()

jest.mock('../../../../utils/hooks/useDefendants', () => ({
  __esModule: true,
  default: () => ({
    updateDefendants: mockUpdateDefendants,
    updateDefendantState: (
      {
        caseId: _caseId,
        defendantId,
        ...update
      }: { caseId: string; defendantId: string },
      setWorkingCase: (fn: (prev: WorkingCase) => WorkingCase) => void,
    ) =>
      setWorkingCase((prev) => ({
        ...prev,
        defendants: prev.defendants?.map((d) =>
          d.id === defendantId ? { ...d, ...update } : d,
        ),
      })),
  }),
}))

// A form context whose working case actually updates, unlike the shared
// wrapper's jest.fn setter.
const StatefulFormContext: FC<
  PropsWithChildren<{ initialCase: WorkingCase }>
> = ({ initialCase, children }) => {
  const [workingCase, setWorkingCase] = useState<WorkingCase>(initialCase)

  return (
    <FormContext.Provider
      value={{
        workingCase,
        setWorkingCase,
        isLoadingWorkingCase: false,
        caseNotFound: false,
        isCaseUpToDate: true,
        refreshCase: jest.fn(),
        getCase: jest.fn(),
        isCreating: false,
      }}
    >
      {children}
    </FormContext.Provider>
  )
}

window.scrollTo = jest.fn()

describe('Prosecutor IndictmentOverview', () => {
  it('should not render a review decision for a defendant whose indictment was cancelled or dismissed (completed for some)', async () => {
    const { container } = render(
      <MockedProvider
        mocks={[...mockCaseTableMembershipQuery('test_id')]}
        addTypename={false}
      >
        <UserContext.Provider value={{ user: reviewerUser }}>
          <IntlProviderWrapper>
            <FormContextWrapper
              theCase={{
                ...mockCase(CaseType.INDICTMENT),
                state: CaseState.COMPLETED,
                indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
                // Reviewer matches the current user so the review decision
                // section is displayed.
                indictmentReviewer: { id: reviewerUser.id },
                defendants: [
                  {
                    id: 'dismissed_defendant_id',
                    created: '2020-09-16T19:50:08.033Z',
                    modified: '2020-09-16T19:51:39.466Z',
                    caseId: 'test_id',
                    name: 'Dismissed Defendant',
                    indictmentReviewDecision: null,
                    indictmentCancelledOrDismissedState: {
                      time: '2020-09-16T19:50:08.033Z',
                      type: CaseIndictmentRulingDecision.DISMISSAL,
                    },
                  },
                  {
                    id: 'active_defendant_id',
                    created: '2020-09-16T19:50:08.033Z',
                    modified: '2020-09-16T19:51:39.466Z',
                    caseId: 'test_id',
                    name: 'Active Defendant',
                    indictmentReviewDecision: null,
                  },
                ],
              }}
            >
              <IndictmentOverview />
            </FormContextWrapper>
          </IntlProviderWrapper>
        </UserContext.Provider>
      </MockedProvider>,
    )

    // The active defendant gets a review decision radio group...
    await waitFor(() =>
      expect(
        container.querySelector('#review-option-appeal-active_defendant_id'),
      ).toBeInTheDocument(),
    )

    // ...but the dismissed defendant does not.
    expect(
      container.querySelector('#review-option-appeal-dismissed_defendant_id'),
    ).not.toBeInTheDocument()
  })

  describe('confirming the review decisions', () => {
    // Two defendants; the first was already reviewed as ACCEPT, the second is
    // still undecided.
    const reviewCase = (): WorkingCase => ({
      ...mockCase(CaseType.INDICTMENT),
      state: CaseState.COMPLETED,
      indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
      indictmentReviewer: { id: reviewerUser.id },
      defendants: [
        {
          id: 'reviewed_defendant_id',
          name: 'Reviewed Defendant',
          indictmentReviewDecision: IndictmentCaseReviewDecision.ACCEPT,
        },
        {
          id: 'undecided_defendant_id',
          name: 'Undecided Defendant',
          indictmentReviewDecision: null,
        },
      ],
    })

    const renderReview = () =>
      render(
        <MockedProvider
          mocks={[...mockCaseTableMembershipQuery('test_id')]}
          addTypename={false}
        >
          <UserContext.Provider value={{ user: reviewerUser }}>
            <IntlProviderWrapper>
              <StatefulFormContext initialCase={reviewCase()}>
                <IndictmentOverview />
                {/* Modals portal into this container, normally supplied by PageLayout */}
                <div id="modal" />
              </StatefulFormContext>
            </IntlProviderWrapper>
          </UserContext.Provider>
        </MockedProvider>,
      )

    beforeEach(() => {
      mockUpdateDefendants.mockReset()
      mockPush.mockReset()
      mockUpdateDefendants.mockResolvedValue(true)
    })

    it('opens one confirmation for the case and saves only the decisions that changed', async () => {
      const { container } = renderReview()

      await waitFor(() =>
        expect(
          container.querySelector(
            '#review-option-appeal-undecided_defendant_id',
          ),
        ).toBeInTheDocument(),
      )
      expect(
        screen.getByRole('button', { name: 'Ljúka yfirlestri' }),
      ).toBeDisabled()

      await userEvent.click(
        screen.getByLabelText('Áfrýja héraðsdómi til Landsréttar', {
          selector: '#review-option-appeal-undecided_defendant_id',
        }),
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Ljúka yfirlestri' }),
      )

      // One modal, whatever the number of defendants.
      expect(await screen.findAllByText('Staðfesta ákvörðun')).toHaveLength(1)

      await userEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

      await waitFor(() => expect(mockUpdateDefendants).toHaveBeenCalledTimes(1))
      expect(mockUpdateDefendants).toHaveBeenCalledWith('test_id', [
        {
          defendantId: 'undecided_defendant_id',
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
        },
      ])
      await waitFor(() => expect(mockPush).toHaveBeenCalled())
    })

    // The decisions are saved together, so a failed save saved none of them
    // and a retry sends them all again.
    it('saves every changed decision in one request and resends them all after a failure', async () => {
      mockUpdateDefendants.mockResolvedValue(false)
      const { container } = renderReview()

      await waitFor(() =>
        expect(
          container.querySelector(
            '#review-option-appeal-undecided_defendant_id',
          ),
        ).toBeInTheDocument(),
      )
      // Change both: the reviewed one flips to APPEAL, the undecided one is set.
      await userEvent.click(
        screen.getByLabelText('Áfrýja héraðsdómi til Landsréttar', {
          selector: '#review-option-appeal-reviewed_defendant_id',
        }),
      )
      await userEvent.click(
        screen.getByLabelText('Áfrýja héraðsdómi til Landsréttar', {
          selector: '#review-option-appeal-undecided_defendant_id',
        }),
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Ljúka yfirlestri' }),
      )
      await userEvent.click(
        await screen.findByRole('button', { name: 'Staðfesta' }),
      )

      const bothDecisions = [
        {
          defendantId: 'reviewed_defendant_id',
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
        },
        {
          defendantId: 'undecided_defendant_id',
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
        },
      ]

      await waitFor(() => expect(mockUpdateDefendants).toHaveBeenCalledTimes(1))
      expect(mockUpdateDefendants).toHaveBeenCalledWith(
        'test_id',
        bothDecisions,
      )
      expect(mockPush).not.toHaveBeenCalled()

      mockUpdateDefendants.mockClear()
      mockUpdateDefendants.mockResolvedValue(true)
      await userEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

      await waitFor(() => expect(mockUpdateDefendants).toHaveBeenCalledTimes(1))
      expect(mockUpdateDefendants).toHaveBeenCalledWith(
        'test_id',
        bothDecisions,
      )
      await waitFor(() => expect(mockPush).toHaveBeenCalled())
    })

    it('stays on the page when a save fails', async () => {
      mockUpdateDefendants.mockResolvedValue(false)
      const { container } = renderReview()

      await waitFor(() =>
        expect(
          container.querySelector(
            '#review-option-appeal-undecided_defendant_id',
          ),
        ).toBeInTheDocument(),
      )
      await userEvent.click(
        screen.getByLabelText('Áfrýja héraðsdómi til Landsréttar', {
          selector: '#review-option-appeal-undecided_defendant_id',
        }),
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Ljúka yfirlestri' }),
      )
      await userEvent.click(
        await screen.findByRole('button', { name: 'Staðfesta' }),
      )

      await waitFor(() => expect(mockUpdateDefendants).toHaveBeenCalledTimes(1))
      expect(mockPush).not.toHaveBeenCalled()
    })
  })

  describe('the verdict appeal the decision comes to', () => {
    // A ruling pronounced long enough ago that the prosecution's deadline still
    // runs, so nothing here is a late appeal unless a test says so.
    const rulingDate = new Date(
      Date.now() - 2 * 24 * 60 * 60 * 1000,
    ).toISOString()
    const openDeadline = new Date(
      Date.now() + 26 * 24 * 60 * 60 * 1000,
    ).toISOString()

    const appealCase = (
      theCase: Partial<WorkingCase> & {
        verdictAppealCase?: WorkingCase['verdictAppealCase']
      },
    ): WorkingCase => ({
      ...mockCase(CaseType.INDICTMENT),
      state: CaseState.COMPLETED,
      indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
      indictmentReviewer: { id: reviewerUser.id },
      rulingDate,
      indictmentAppealDeadline: openDeadline,
      defendants: [
        {
          id: 'defendant_id',
          name: 'Jón Sigurður Jónsson',
          indictmentReviewDecision: null,
          verdict: {
            id: 'verdict_id',
            appealDecision: VerdictAppealDecision.ACCEPT,
          },
        },
      ],
      ...theCase,
    })

    const renderCase = (theCase: WorkingCase, features: Feature[] = []) =>
      render(
        <MockedProvider
          mocks={[...mockCaseTableMembershipQuery('test_id')]}
          addTypename={false}
        >
          <FeatureContext.Provider value={{ features, isLoading: false }}>
            <UserContext.Provider value={{ user: reviewerUser }}>
              <IntlProviderWrapper>
                <StatefulFormContext initialCase={theCase}>
                  <IndictmentOverview />
                  <div id="modal" />
                </StatefulFormContext>
              </IntlProviderWrapper>
            </UserContext.Provider>
          </FeatureContext.Provider>
        </MockedProvider>,
      )

    beforeEach(() => {
      mockUpdateDefendants.mockReset()
      mockPush.mockReset()
      mockUpdateDefendants.mockResolvedValue(true)
    })

    // The card the reviewer reads before deciding: where the defendant stands,
    // and how long the prosecution has left.
    it('shows the defendant stance and the prosecution deadline', async () => {
      renderCase(appealCase({}))

      expect(
        await screen.findByText('• Afstaða dómfellda: Unir dómi'),
      ).toBeInTheDocument()
      expect(
        screen.getByText(
          `• Áfrýjunarfrestur ákæruvalds: ${formatDate(openDeadline)}`,
        ),
      ).toBeInTheDocument()
    })

    it('reports the appeal on the card once the prosecution has made it', async () => {
      renderCase(
        appealCase({
          verdictAppealCase: {
            id: 'verdict_appeal_case_id',
            appealState: AppealCaseState.APPEALED,
            appealEventLogs: [
              {
                id: 'event_id',
                created: '2026-05-25T10:00:00.000Z',
                eventType: AppealEventType.APPEALED,
                defendantId: 'defendant_id',
                userRole: UserRole.PROSECUTOR,
              },
            ],
          },
        }),
      )

      expect(
        await screen.findByText('• Ákæruvaldið áfrýjaði 25.05.2026'),
      ).toBeInTheDocument()
      expect(
        screen.queryByText(/Áfrýjunarfrestur ákæruvalds/),
      ).not.toBeInTheDocument()
    })

    it('spells out every decision being confirmed', async () => {
      renderCase(appealCase({}))

      await userEvent.click(
        await screen.findByLabelText('Áfrýja héraðsdómi til Landsréttar', {
          selector: '#review-option-appeal-defendant_id',
        }),
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Ljúka yfirlestri' }),
      )

      expect(
        await screen.findByText('Viltu staðfesta eftirfarandi ákvörðun:'),
      ).toBeInTheDocument()
      expect(screen.getByText('Jón Sigurður Jónsson:')).toBeInTheDocument()
      // The page footer carries a "Til baka" of its own, so the modal's is
      // picked out by its own test id.
      expect(screen.getByTestId('modalSecondaryButton')).toHaveTextContent(
        'Til baka',
      )
    })

    // The deadline is soft: the appeal goes through, but the reviewer is told
    // it is late before confirming.
    it('warns before an appeal made after the deadline', async () => {
      const expired = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
      renderCase(appealCase({ indictmentAppealDeadline: expired }), [
        Feature.INDICTMENT_APPEAL,
      ])

      await userEvent.click(
        await screen.findByLabelText('Áfrýja héraðsdómi til Landsréttar', {
          selector: '#review-option-appeal-defendant_id',
        }),
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Ljúka yfirlestri' }),
      )

      expect(
        await screen.findByText('Áfrýjun eftir að fresti lauk'),
      ).toBeInTheDocument()
      expect(
        screen.getByText(`Áfrýjunarfrestur rann út ${formatDate(expired)}.`),
      ).toBeInTheDocument()
    })

    // Once the court of appeals has the appeal, the decision that made it is no
    // longer the reviewer's to change.
    it.each([AppealCaseState.RECEIVED, AppealCaseState.COMPLETED])(
      'locks the decision once the appeal is %s',
      async (appealState) => {
        const { container } = renderCase(
          appealCase({
            verdictAppealCase: {
              id: 'verdict_appeal_case_id',
              appealState,
              appealEventLogs: [],
            },
          }),
          [Feature.INDICTMENT_APPEAL],
        )

        await waitFor(() =>
          expect(
            container.querySelector('#review-option-appeal-defendant_id'),
          ).toBeDisabled(),
        )
        expect(
          container.querySelector('#review-option-accept-defendant_id'),
        ).toBeDisabled()
        expect(
          screen.queryByRole('button', { name: 'Ljúka yfirlestri' }),
        ).not.toBeInTheDocument()
      },
    )

    // While the appeal is still the reviewer's, the decision stays theirs.
    it.each([AppealCaseState.APPEALED, AppealCaseState.WITHDRAWN])(
      'leaves the decision open while the appeal is %s',
      async (appealState) => {
        const { container } = renderCase(
          appealCase({
            verdictAppealCase: {
              id: 'verdict_appeal_case_id',
              appealState,
              appealEventLogs: [],
            },
          }),
          [Feature.INDICTMENT_APPEAL],
        )

        await waitFor(() =>
          expect(
            container.querySelector('#review-option-appeal-defendant_id'),
          ).not.toBeDisabled(),
        )
        expect(
          screen.getByRole('button', { name: 'Ljúka yfirlestri' }),
        ).toBeInTheDocument()
      },
    )

    // Once the court of appeals has called its sessions, they are on the
    // prosecutor's agenda the way a district court session is: every one of
    // them, with its type, date, time and courtroom.
    describe('the sessions the court of appeals has called', () => {
      const daysFromNow = (days: number, hours: number): Date => {
        const date = new Date()
        date.setDate(date.getDate() + days)
        date.setHours(hours, 15, 0, 0)

        return date
      }
      const mainHearing = daysFromNow(30, 9)
      const preparatoryHearing = daysFromNow(10, 13)

      const withSessions = (appealState: AppealCaseState) =>
        appealCase({
          verdictAppealCase: {
            id: 'verdict_appeal_case_id',
            appealState,
            appealEventLogs: [],
            courtSessions: [
              {
                id: 'main_hearing_id',
                sessionType: AppealCourtSessionType.MAIN_HEARING,
                sessionDate: mainHearing.toISOString(),
                courtRoom: '101',
              },
              {
                id: 'preparatory_hearing_id',
                sessionType: AppealCourtSessionType.PREPARATORY_HEARING,
                sessionDate: preparatoryHearing.toISOString(),
                courtRoom: '102',
              },
            ],
          },
        })

      it('puts every booked session on the one agenda card', async () => {
        renderCase(withSessions(AppealCaseState.RECEIVED), [
          Feature.INDICTMENT_APPEAL,
        ])

        expect(await screen.findByText('Á dagskrá')).toBeInTheDocument()
        expect(screen.getAllByText('Á dagskrá')).toHaveLength(1)
        expect(screen.getByText('Aðalmeðferð')).toBeInTheDocument()
        expect(
          screen.getByText(formatDate(mainHearing, 'PPPp') ?? ''),
        ).toBeInTheDocument()
        expect(screen.getByText('Dómsalur 101')).toBeInTheDocument()
        expect(screen.getByText('Undirbúningsþinghald')).toBeInTheDocument()
        expect(
          screen.getByText(formatDate(preparatoryHearing, 'PPPp') ?? ''),
        ).toBeInTheDocument()
        expect(screen.getByText('Dómsalur 102')).toBeInTheDocument()
      })

      // A log of what the court called, so the entries stay once it has ruled.
      it('keeps the entries once the court of appeals has ruled', async () => {
        renderCase(withSessions(AppealCaseState.COMPLETED), [
          Feature.INDICTMENT_APPEAL,
        ])

        expect(await screen.findByText('Á dagskrá')).toBeInTheDocument()
        expect(screen.getByText('Aðalmeðferð')).toBeInTheDocument()
        expect(screen.getByText('Undirbúningsþinghald')).toBeInTheDocument()
      })
    })

    describe('the concluding words of the court of appeals', () => {
      const conclusion = 'Hinn áfrýjaði dómur skal vera óraskaður.'

      const withConclusion = (appealState: AppealCaseState) =>
        appealCase({
          verdictAppealCase: {
            id: 'verdict_appeal_case_id',
            appealState,
            appealEventLogs: [],
            appealConclusion: conclusion,
          },
        })

      it('shows them once the verdict appeal is completed', async () => {
        renderCase(withConclusion(AppealCaseState.COMPLETED))

        expect(
          await screen.findByText('Dómsorð Landsréttar'),
        ).toBeInTheDocument()
        expect(screen.getByText(conclusion)).toBeInTheDocument()
      })

      it('does not show them before the verdict appeal is completed', async () => {
        renderCase(withConclusion(AppealCaseState.READY_TO_COMPLETE))

        await screen.findByText('• Afstaða dómfellda: Unir dómi')
        expect(
          screen.queryByText('Dómsorð Landsréttar'),
        ).not.toBeInTheDocument()
        expect(screen.queryByText(conclusion)).not.toBeInTheDocument()
      })
    })
  })

  // The case is back from the court of appeals and the prosecutor who argued
  // the appeal decides on that court's verdict.
  describe('reviewing the court of appeals verdict', () => {
    const appealProsecutorUser: User = {
      ...reviewerUser,
      id: 'appeal_prosecutor_id',
    }
    const appealRulingDate = new Date(
      Date.now() - 2 * 24 * 60 * 60 * 1000,
    ).toISOString()
    const { deadlineDate } = getIndictmentAppealDeadline({
      baseDate: new Date(appealRulingDate),
    })

    const returnedCase = (theCase: Partial<WorkingCase> = {}): WorkingCase => ({
      ...mockCase(CaseType.INDICTMENT),
      state: CaseState.COMPLETED,
      indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
      indictmentReviewer: { id: 'another_reviewer_id' },
      appealProsecutor: {
        id: appealProsecutorUser.id,
        name: 'Appeal Prosecutor',
      },
      verdictAppealCase: {
        id: 'verdict_appeal_case_id',
        appealState: AppealCaseState.COMPLETED,
        appealRulingDate,
        appealEventLogs: [],
      },
      defendants: [
        {
          id: 'decided_defendant_id',
          name: 'Decided Defendant',
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
          appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT,
          // Served, so the district court round has an alert to show.
          verdict: {
            id: 'verdict_id',
            serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
            serviceDate: '2020-09-16T19:50:08.033Z',
          },
        },
        {
          id: 'undecided_defendant_id',
          name: 'Undecided Defendant',
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
          appealVerdictReviewDecision: null,
        },
        {
          id: 'dismissed_defendant_id',
          name: 'Dismissed Defendant',
          indictmentCancelledOrDismissedState: {
            type: CaseIndictmentRulingDecision.DISMISSAL,
            time: '2020-09-16T19:50:08.033Z',
          },
        },
      ],
      ...theCase,
    })

    const renderCase = (
      theCase: WorkingCase,
      user: User = appealProsecutorUser,
      features: Feature[] = [Feature.INDICTMENT_APPEAL],
    ) =>
      render(
        <MockedProvider
          mocks={[...mockCaseTableMembershipQuery('test_id')]}
          addTypename={false}
        >
          <FeatureContext.Provider value={{ features, isLoading: false }}>
            <UserContext.Provider value={{ user }}>
              <IntlProviderWrapper>
                <StatefulFormContext initialCase={theCase}>
                  <IndictmentOverview />
                  <div id="modal" />
                </StatefulFormContext>
              </IntlProviderWrapper>
            </UserContext.Provider>
          </FeatureContext.Provider>
        </MockedProvider>,
      )

    const acceptOf = (defendantId: string) =>
      `#appeal-verdict-review-ACCEPT-${defendantId}`
    const requestOf = (defendantId: string) =>
      `#appeal-verdict-review-REQUEST_LEAVE_TO_APPEAL-${defendantId}`

    beforeEach(() => {
      mockUpdateDefendants.mockReset()
      mockPush.mockReset()
      mockUpdateDefendants.mockResolvedValue(true)
    })

    it('offers the decision for every defendant who received a verdict', async () => {
      const { container } = renderCase(returnedCase())

      await waitFor(() =>
        expect(
          container.querySelector(acceptOf('undecided_defendant_id')),
        ).toBeInTheDocument(),
      )
      // By label, so a radio that lost its label would not pass for one.
      expect(
        screen.getByLabelText('Áfrýjunarleyfi til Hæstaréttar', {
          selector: requestOf('undecided_defendant_id'),
        }),
      ).not.toBeChecked()
      expect(
        screen.getByLabelText('Una dómi Landsréttar', {
          selector: acceptOf('decided_defendant_id'),
        }),
      ).toBeChecked()
      expect(
        container.querySelector(acceptOf('dismissed_defendant_id')),
      ).not.toBeInTheDocument()
    })

    it('shows the prosecution deadline on the court of appeals verdict for each of them', async () => {
      renderCase(returnedCase())

      expect(
        await screen.findAllByText(
          `• Áfrýjunarfrestur ákæruvalds: ${formatDate(deadlineDate)}`,
        ),
      ).toHaveLength(2)
      expect(screen.getAllByText('Dómur Landsréttar')).toHaveLength(2)
    })

    // What the page shows of the district court round steps aside, also for a
    // user who reviewed the district court verdict as well.
    it('replaces the district court review, penalties note and verdict service', async () => {
      const { container } = renderCase(
        returnedCase({ indictmentReviewer: { id: appealProsecutorUser.id } }),
      )

      await waitFor(() =>
        expect(
          container.querySelector(acceptOf('undecided_defendant_id')),
        ).toBeInTheDocument(),
      )
      expect(
        container.querySelector('#review-option-appeal-undecided_defendant_id'),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByText('Áfrýja héraðsdómi til Landsréttar'),
      ).not.toBeInTheDocument()
      expect(
        container.querySelector('[name="penalties"]'),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByText('Dómur birtur - Decided Defendant'),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByText('Áfrýjunarfrestur dómfellda', { exact: false }),
      ).not.toBeInTheDocument()
      expect(screen.getByText('Skjöl héraðsdóms')).toBeInTheDocument()
    })

    it('saves only the decisions that changed and leaves the page', async () => {
      renderCase(returnedCase())

      const button = await screen.findByRole('button', {
        name: 'Ljúka yfirlestri',
      })
      expect(button).toBeDisabled()

      await userEvent.click(
        screen.getByLabelText('Áfrýjunarleyfi til Hæstaréttar', {
          selector: requestOf('undecided_defendant_id'),
        }),
      )
      await userEvent.click(button)

      expect(await screen.findAllByText('Staðfesta ákvörðun')).toHaveLength(1)
      expect(
        screen.getByText('Undecided Defendant:', { exact: false }),
      ).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

      await waitFor(() => expect(mockUpdateDefendants).toHaveBeenCalledTimes(1))
      expect(mockUpdateDefendants).toHaveBeenCalledWith('test_id', [
        {
          defendantId: 'undecided_defendant_id',
          appealVerdictReviewDecision:
            AppealVerdictReviewDecision.REQUEST_LEAVE_TO_APPEAL,
        },
      ])
      await waitFor(() => expect(mockPush).toHaveBeenCalled())
    })

    it('stays on the page when the save fails', async () => {
      mockUpdateDefendants.mockResolvedValue(false)
      renderCase(returnedCase())

      await userEvent.click(
        await screen.findByLabelText('Una dómi Landsréttar', {
          selector: acceptOf('undecided_defendant_id'),
        }),
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Ljúka yfirlestri' }),
      )
      await userEvent.click(screen.getByRole('button', { name: 'Staðfesta' }))

      await waitFor(() => expect(mockUpdateDefendants).toHaveBeenCalledTimes(1))
      expect(mockPush).not.toHaveBeenCalled()
    })

    // The page can stay mounted while the case changes, as when going back
    // and forth in history. The decisions one case loaded with must not pass
    // for the next one's, or its saved decisions would read as changes.
    it('does not measure a case against the decisions of the one before it', async () => {
      const decidedCase = returnedCase({
        id: 'another_case_id',
        defendants: [
          {
            id: 'undecided_defendant_id',
            name: 'Undecided Defendant',
            appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT,
          },
        ],
      })

      const SwitchingFormContext: FC<PropsWithChildren> = ({ children }) => {
        const [workingCase, setWorkingCase] = useState<WorkingCase>(
          returnedCase(),
        )

        return (
          <FormContext.Provider
            value={{
              workingCase,
              setWorkingCase,
              isLoadingWorkingCase: false,
              caseNotFound: false,
              isCaseUpToDate: true,
              refreshCase: jest.fn(),
              getCase: jest.fn(),
              isCreating: false,
            }}
          >
            <button onClick={() => setWorkingCase(decidedCase)}>
              switch case
            </button>
            {children}
          </FormContext.Provider>
        )
      }

      render(
        <MockedProvider
          mocks={[
            ...mockCaseTableMembershipQuery('test_id'),
            ...mockCaseTableMembershipQuery('another_case_id'),
          ]}
          addTypename={false}
        >
          <FeatureContext.Provider
            value={{ features: [Feature.INDICTMENT_APPEAL], isLoading: false }}
          >
            <UserContext.Provider value={{ user: appealProsecutorUser }}>
              <IntlProviderWrapper>
                <SwitchingFormContext>
                  <IndictmentOverview />
                  <div id="modal" />
                </SwitchingFormContext>
              </IntlProviderWrapper>
            </UserContext.Provider>
          </FeatureContext.Provider>
        </MockedProvider>,
      )

      await screen.findByRole('button', { name: 'Ljúka yfirlestri' })
      await userEvent.click(screen.getByRole('button', { name: 'switch case' }))

      expect(
        await screen.findByRole('button', { name: 'Breyta ákvörðun' }),
      ).toBeDisabled()
    })

    // A case can carry a ruling appeal as well: a dismissal repealed on
    // appeal goes back to the district court and may end in a judgment that
    // is appealed in turn. The card must describe the verdict appeal then.
    it('describes the verdict appeal on the info card when the case also has a ruling appeal', async () => {
      renderCase(
        returnedCase({
          appealCase: {
            id: 'ruling_appeal_case_id',
            appealType: AppealCaseType.RULING,
            appealState: AppealCaseState.COMPLETED,
            appealCaseNumber: '111/2025',
          },
          verdictAppealCase: {
            id: 'verdict_appeal_case_id',
            appealType: AppealCaseType.VERDICT,
            appealState: AppealCaseState.COMPLETED,
            appealCaseNumber: '555/2026',
            appealRulingDate,
            appealEventLogs: [],
          },
        }),
      )

      expect(await screen.findByText('555/2026')).toBeInTheDocument()
      expect(screen.queryByText('111/2025')).not.toBeInTheDocument()
      expect(screen.getByText('Saksóknari')).toBeInTheDocument()
      expect(screen.getByText('Appeal Prosecutor')).toBeInTheDocument()
    })

    it('offers to change a review that was already finished', async () => {
      renderCase(
        returnedCase({
          defendants: [
            {
              id: 'decided_defendant_id',
              name: 'Decided Defendant',
              appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT,
            },
          ],
        }),
      )

      expect(
        await screen.findByRole('button', { name: 'Breyta ákvörðun' }),
      ).toBeDisabled()
    })

    // "Not loaded yet" reads as hidden, so until the features are known the
    // page shows neither round rather than the district court's by mistake.
    it('waits for the features before choosing a round', async () => {
      const { container } = render(
        <MockedProvider
          mocks={[...mockCaseTableMembershipQuery('test_id')]}
          addTypename={false}
        >
          <FeatureContext.Provider value={{ features: [], isLoading: true }}>
            <UserContext.Provider value={{ user: appealProsecutorUser }}>
              <IntlProviderWrapper>
                <StatefulFormContext initialCase={returnedCase()}>
                  <IndictmentOverview />
                </StatefulFormContext>
              </IntlProviderWrapper>
            </UserContext.Provider>
          </FeatureContext.Provider>
        </MockedProvider>,
      )

      expect(
        screen.queryByRole('heading', { level: 1, name: 'Máli lokið' }),
      ).not.toBeInTheDocument()
      expect(
        container.querySelector('[name="penalties"]'),
      ).not.toBeInTheDocument()
    })

    // The district court reviewer who did not argue the appeal keeps their
    // own round on the page: the decision they took, locked by the appeal.
    it('leaves the district court reviewer their own decision', async () => {
      const { container } = renderCase(
        returnedCase({ indictmentReviewer: { id: reviewerUser.id } }),
        reviewerUser,
      )

      await screen.findByRole('heading', { level: 1, name: 'Máli lokið' })
      expect(
        container.querySelector('#review-option-appeal-undecided_defendant_id'),
      ).toBeInTheDocument()
      expect(
        container.querySelector(acceptOf('undecided_defendant_id')),
      ).not.toBeInTheDocument()
    })

    // The decision is the appeal prosecutor's, once the outcome is released,
    // and only where verdict appeals are switched on.
    it.each([
      ['another prosecutor', returnedCase(), reviewerUser, undefined],
      [
        'an appeal the court has not completed',
        returnedCase({
          verdictAppealCase: {
            id: 'verdict_appeal_case_id',
            appealState: AppealCaseState.READY_TO_COMPLETE,
            appealEventLogs: [],
          },
        }),
        appealProsecutorUser,
        undefined,
      ],
      ['the feature hidden', returnedCase(), appealProsecutorUser, []],
    ] as [string, WorkingCase, User, Feature[] | undefined][])(
      'does not offer the decision to %s',
      async (_, theCase, user, features) => {
        const { container } = renderCase(theCase, user, features)

        await screen.findByRole('heading', { level: 1, name: 'Máli lokið' })
        expect(
          container.querySelector(acceptOf('undecided_defendant_id')),
        ).not.toBeInTheDocument()
        expect(screen.queryByText('Skjöl héraðsdóms')).not.toBeInTheDocument()
        expect(
          screen.queryByRole('button', { name: 'Ljúka yfirlestri' }),
        ).not.toBeInTheDocument()
        // And nothing of the district court round is taken from them.
        expect(
          container.querySelector('[name="penalties"]'),
        ).toBeInTheDocument()
        expect(
          screen.getByText('Dómur birtur - Decided Defendant'),
        ).toBeInTheDocument()
      },
    )
  })
})
