import type { MockedResponse } from '@apollo/client/testing'
import { MockedProvider } from '@apollo/client/testing'
import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useState } from 'react'

import { formatDate } from '@island.is/judicial-system/formatters'
import { Feature } from '@island.is/judicial-system/types'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import {
  FeatureContext,
  FormContext,
} from '@island.is/judicial-system-web/src/components'
import {
  AppealCaseState,
  AppealCourtSessionType,
  AppealEventType,
  CaseFileCategory,
  CaseIndictmentRulingDecision,
  CaseState,
  CaseType,
  ServiceRequirement,
  UserRole,
  VerdictServiceStatus,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { SyncAppealVerdictServiceStatusesDocument } from '@island.is/judicial-system-web/src/utils/hooks/useAppealVerdict/syncAppealVerdictServiceStatuses.generated'
import {
  mockCase,
  mockCaseTableMembershipQuery,
  mockProsecutorSelectionUsersQuery,
} from '@island.is/judicial-system-web/src/utils/mocks'
import {
  FormContextWrapper,
  IntlProviderWrapper,
  UserContextWrapper,
} from '@island.is/judicial-system-web/src/utils/testHelpers'

import Overview from './Overview'

jest.mock('next/router', () => ({
  useRouter() {
    return {
      pathname: '',
      push: jest.fn(),
    }
  },
}))

window.scrollTo = jest.fn()

// Keeps the working case in state so merges done through setWorkingCase show
// up in the rendered page, unlike the static wrapper in the shared helpers.
const StatefulFormContext = ({
  theCase,
  children,
}: {
  theCase: WorkingCase
  children: ReactNode
}) => {
  const [workingCase, setWorkingCase] = useState(theCase)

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

describe('PublicProsecutor Overview', () => {
  it('should not render a verdict timeline card for a defendant whose indictment was cancelled or dismissed (completed for some)', async () => {
    render(
      <MockedProvider
        mocks={[
          ...mockCaseTableMembershipQuery('test_id'),
          ...mockProsecutorSelectionUsersQuery,
        ]}
        addTypename={false}
      >
        <UserContextWrapper userRole={UserRole.PUBLIC_PROSECUTOR_STAFF}>
          <IntlProviderWrapper>
            <FormContextWrapper
              theCase={{
                ...mockCase(CaseType.INDICTMENT),
                indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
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
              <Overview />
            </FormContextWrapper>
          </IntlProviderWrapper>
        </UserContextWrapper>
      </MockedProvider>,
    )

    const timelineCards = await screen.findAllByTestId('verdictTimelineCard')

    expect(timelineCards).toHaveLength(1)
    expect(
      within(timelineCards[0]).getByText('Active Defendant'),
    ).toBeInTheDocument()
  })

  describe('the appeal-process section', () => {
    const appealedCase: WorkingCase = {
      ...mockCase(CaseType.INDICTMENT),
      state: CaseState.COMPLETED,
      indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
      defendants: [
        {
          id: 'defendant_id',
          name: 'Jón Sigurður Jónsson',
          appealDefenderName: 'Vaka Dagsdóttir',
        },
      ],
      caseFiles: [
        {
          id: 'declaration_id',
          name: 'yfirlysing.pdf',
          category: CaseFileCategory.DEFENDANT_APPEAL_DECLARATION,
          defendantId: 'defendant_id',
          created: '2026-08-16T13:34:00.000Z',
          isKeyAccessible: true,
        },
      ],
    }

    const renderOverview = (features: Feature[]) =>
      render(
        <MockedProvider
          mocks={[
            ...mockCaseTableMembershipQuery('test_id'),
            ...mockProsecutorSelectionUsersQuery,
          ]}
          addTypename={false}
        >
          <FeatureContext.Provider value={{ features, isLoading: false }}>
            <UserContextWrapper userRole={UserRole.PUBLIC_PROSECUTOR_STAFF}>
              <IntlProviderWrapper>
                <FormContextWrapper theCase={appealedCase}>
                  <Overview />
                </FormContextWrapper>
              </IntlProviderWrapper>
            </UserContextWrapper>
          </FeatureContext.Provider>
        </MockedProvider>,
      )

    it('should list the appeal declaration, sent in by the defender who appealed', async () => {
      renderOverview([Feature.INDICTMENT_APPEAL])

      expect(await screen.findByText('Áfrýjunarferli')).toBeInTheDocument()
      expect(screen.getByText('yfirlysing.pdf')).toBeInTheDocument()
      expect(screen.getByText('Verjandi (VD) sendi inn')).toBeInTheDocument()
    })

    it('should stay away while the feature is hidden', async () => {
      renderOverview([])

      expect(await screen.findAllByTestId('verdictTimelineCard')).toHaveLength(
        1,
      )
      expect(screen.queryByText('Áfrýjunarferli')).not.toBeInTheDocument()
    })
  })

  // Same agenda card the district prosecutor overview already shows: every
  // booked Landsréttur session, with type, date, time and courtroom.
  describe('the sessions the court of appeals has called', () => {
    const daysFromNow = (days: number, hours: number): Date => {
      const date = new Date()
      date.setDate(date.getDate() + days)
      date.setHours(hours, 15, 0, 0)

      return date
    }
    const mainHearing = daysFromNow(30, 9)
    const preparatoryHearing = daysFromNow(10, 13)

    const renderWithSessions = () =>
      render(
        <MockedProvider
          mocks={[
            ...mockCaseTableMembershipQuery('test_id'),
            ...mockProsecutorSelectionUsersQuery,
          ]}
          addTypename={false}
        >
          <UserContextWrapper userRole={UserRole.PUBLIC_PROSECUTOR_STAFF}>
            <IntlProviderWrapper>
              <FormContextWrapper
                theCase={{
                  ...mockCase(CaseType.INDICTMENT),
                  state: CaseState.COMPLETED,
                  indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
                  defendants: [
                    {
                      id: 'defendant_id',
                      name: 'Jón Sigurður Jónsson',
                    },
                  ],
                  verdictAppealCase: {
                    id: 'verdict_appeal_case_id',
                    appealState: AppealCaseState.RECEIVED,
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
                }}
              >
                <Overview />
              </FormContextWrapper>
            </IntlProviderWrapper>
          </UserContextWrapper>
        </MockedProvider>,
      )

    it('puts every booked session on the one agenda card', async () => {
      renderWithSessions()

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
  })

  describe('the Landsréttur verdict service decision', () => {
    const completedCase = (
      appealVerdicts: NonNullable<
        NonNullable<WorkingCase['defendants']>[number]['appealVerdicts']
      > = [],
    ): WorkingCase => ({
      ...mockCase(CaseType.INDICTMENT),
      state: CaseState.COMPLETED,
      indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
      defendants: [
        {
          id: 'defendant_id',
          name: 'Jón Sigurður Jónsson',
          nationalId: '0000000000',
          appealVerdicts,
        },
      ],
      verdictAppealCase: {
        id: 'verdict_appeal_case_id',
        appealState: AppealCaseState.COMPLETED,
        appealConclusion: 'Hinn áfrýjaði dómur skal vera óraskaður.',
        appealEventLogs: [
          {
            id: 'appealed_event_id',
            eventType: AppealEventType.APPEALED,
            userRole: UserRole.DEFENDER,
            defendantId: 'defendant_id',
            created: '2026-08-16T13:34:00.000Z',
          },
        ],
      },
    })

    const renderOverview = ({
      theCase,
      features = [Feature.INDICTMENT_APPEAL],
      userRole = UserRole.PUBLIC_PROSECUTOR_STAFF,
      extraMocks = [],
    }: {
      theCase: WorkingCase
      features?: Feature[]
      userRole?: UserRole
      extraMocks?: MockedResponse[]
    }) =>
      render(
        <MockedProvider
          mocks={[
            ...mockCaseTableMembershipQuery('test_id'),
            ...mockProsecutorSelectionUsersQuery,
            ...extraMocks,
          ]}
          addTypename={false}
        >
          <FeatureContext.Provider value={{ features, isLoading: false }}>
            <UserContextWrapper userRole={userRole}>
              <IntlProviderWrapper>
                <StatefulFormContext theCase={theCase}>
                  <Overview />
                </StatefulFormContext>
              </IntlProviderWrapper>
            </UserContextWrapper>
          </FeatureContext.Provider>
        </MockedProvider>,
      )

    it('lets staff choose how the Landsréttur verdict is served', async () => {
      renderOverview({ theCase: completedCase() })

      expect(
        await screen.findByText(/Birta skal dómfellda dóminn/),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Dómfelldi var viðstaddur dómsuppkvaðningu'),
      ).toBeInTheDocument()
      expect(screen.getByText('Birting dóms ekki þörf')).toBeInTheDocument()
      expect(screen.getByText('Dómsorð Landsréttar')).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Staðfesta ákvörðun' }),
      ).toBeDisabled()
    })

    it('shows the information checkboxes when service is required', async () => {
      renderOverview({
        theCase: completedCase([
          {
            id: 'appeal_verdict_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.REQUIRED,
          },
        ]),
      })

      expect(
        await screen.findByText('Upplýsingagjöf til dómfellda'),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Staðfesta ákvörðun' }),
      ).toBeEnabled()
    })

    it('does not offer correcting once the verdict is with the police', async () => {
      renderOverview({
        theCase: completedCase([
          {
            id: 'appeal_verdict_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.REQUIRED,
            sentToServiceDate: '2026-08-17T10:00:00.000Z',
            externalPoliceDocumentId: 'police_document_id',
          },
        ]),
      })

      expect(
        await screen.findByText(/Birta skal dómfellda dóminn/),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Staðfesta ákvörðun' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Leiðrétta ákvörðun' }),
      ).not.toBeInTheDocument()
    })

    it('offers correcting a decision that is not yet with the police', async () => {
      renderOverview({
        theCase: completedCase([
          {
            id: 'appeal_verdict_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.REQUIRED,
            sentToServiceDate: '2026-08-17T10:00:00.000Z',
          },
        ]),
      })

      expect(
        await screen.findByRole('button', { name: 'Leiðrétta ákvörðun' }),
      ).toBeInTheDocument()
    })

    it('tells staff when service of the verdict failed', async () => {
      renderOverview({
        theCase: completedCase([
          {
            id: 'appeal_verdict_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.REQUIRED,
            sentToServiceDate: '2026-08-17T10:00:00.000Z',
            externalPoliceDocumentId: 'police_document_id',
            serviceStatus: VerdictServiceStatus.FAILED,
          },
        ]),
      })

      expect(
        await screen.findByText(
          'Birting dóms Landsréttar mistókst - Jón Sigurður Jónsson',
        ),
      ).toBeInTheDocument()
    })

    it('quietly syncs the service status and shows the served banner', async () => {
      const syncedAppealVerdict = {
        id: 'appeal_verdict_id',
        caseId: 'test_id',
        defendantId: 'defendant_id',
        serviceRequirement: ServiceRequirement.REQUIRED,
        serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
        serviceDate: '2026-08-18T10:00:00.000Z',
        sentToServiceDate: '2026-08-17T10:00:00.000Z',
        externalPoliceDocumentId: 'police_document_id',
        appealDecision: null,
        serviceInformationForDefendant: null,
        servedBy: null,
        comment: null,
      }

      renderOverview({
        theCase: completedCase([
          {
            id: 'appeal_verdict_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.REQUIRED,
            sentToServiceDate: '2026-08-17T10:00:00.000Z',
            externalPoliceDocumentId: 'police_document_id',
          },
        ]),
        extraMocks: [
          {
            request: {
              query: SyncAppealVerdictServiceStatusesDocument,
              variables: { input: { caseId: 'test_id' } },
            },
            result: {
              data: { syncAppealVerdictServiceStatuses: [syncedAppealVerdict] },
            },
          },
        ],
      })

      expect(
        await screen.findByText(
          'Dómur Landsréttar í birtingarferli - Jón Sigurður Jónsson',
        ),
      ).toBeInTheDocument()
      expect(
        await screen.findByText(
          'Dómur Landsréttar birtur - Jón Sigurður Jónsson',
        ),
      ).toBeInTheDocument()
    })

    it('stays away while the feature is hidden', async () => {
      renderOverview({ theCase: completedCase(), features: [] })

      expect(await screen.findAllByTestId('verdictTimelineCard')).toHaveLength(
        1,
      )
      expect(
        screen.queryByText(/Birta skal dómfellda dóminn/),
      ).not.toBeInTheDocument()
    })

    it('stays away until the Landsréttur appeal is completed', async () => {
      const theCase = completedCase()

      renderOverview({
        theCase: {
          ...theCase,
          verdictAppealCase: {
            ...theCase.verdictAppealCase,
            id: 'verdict_appeal_case_id',
            appealState: AppealCaseState.RECEIVED,
          },
        },
      })

      expect(await screen.findAllByTestId('verdictTimelineCard')).toHaveLength(
        1,
      )
      expect(
        screen.queryByText(/Birta skal dómfellda dóminn/),
      ).not.toBeInTheDocument()
    })

    it('does not let users outside the public prosecution office edit', async () => {
      renderOverview({
        theCase: completedCase(),
        userRole: UserRole.PROSECUTOR,
      })

      expect(
        await screen.findByText(/Birta skal dómfellda dóminn/),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Staðfesta ákvörðun' }),
      ).not.toBeInTheDocument()
    })
  })
})
