import type { ReactNode } from 'react'
import { useState } from 'react'
import { GraphQLError } from 'graphql'
import type { MockedResponse } from '@apollo/client/testing'
import { MockedProvider } from '@apollo/client/testing'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { formatDate } from '@island.is/judicial-system/formatters'
import { Feature } from '@island.is/judicial-system/types'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import {
  FeatureContext,
  FormContext,
} from '@island.is/judicial-system-web/src/components'
import { container as skeleton } from '@island.is/judicial-system-web/src/components/Skeleton/Skeleton.css'
import { gridRow } from '@island.is/judicial-system-web/src/components/VerdictAppealDecisionChoice/VerdictAppealDecisionChoice.css'
import {
  AppealCaseState,
  AppealCourtSessionType,
  AppealEventType,
  CaseFileCategory,
  CaseIndictmentRulingDecision,
  CaseState,
  CaseType,
  InformationForDefendant,
  ServiceRequirement,
  UserRole,
  VerdictServiceStatus,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { ClearAppealVerdictServiceDecisionConfirmationDocument } from '@island.is/judicial-system-web/src/utils/hooks/useAppealVerdict/clearAppealVerdictServiceDecisionConfirmation.generated'
import { ConfirmAppealVerdictServiceDecisionDocument } from '@island.is/judicial-system-web/src/utils/hooks/useAppealVerdict/confirmAppealVerdictServiceDecision.generated'
import { SyncAppealVerdictServiceStatusesDocument } from '@island.is/judicial-system-web/src/utils/hooks/useAppealVerdict/syncAppealVerdictServiceStatuses.generated'
import { UpdateAppealVerdictDocument } from '@island.is/judicial-system-web/src/utils/hooks/useAppealVerdict/updateAppealVerdict.generated'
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
        <FeatureContext.Provider value={{ features: [], isLoading: false }}>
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
        </FeatureContext.Provider>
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
          <FeatureContext.Provider value={{ features: [], isLoading: false }}>
            <UserContextWrapper userRole={UserRole.PUBLIC_PROSECUTOR_STAFF}>
              <IntlProviderWrapper>
                <FormContextWrapper
                  theCase={{
                    ...mockCase(CaseType.INDICTMENT),
                    state: CaseState.COMPLETED,
                    indictmentRulingDecision:
                      CaseIndictmentRulingDecision.RULING,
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
                          sessionType:
                            AppealCourtSessionType.PREPARATORY_HEARING,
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
          </FeatureContext.Provider>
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

  describe('the concluding words of the court of appeals', () => {
    const conclusion = 'Hinn áfrýjaði dómur skal vera óraskaður.'

    const renderWithVerdictAppeal = (appealState: AppealCaseState) =>
      render(
        <MockedProvider
          mocks={[
            ...mockCaseTableMembershipQuery('test_id'),
            ...mockProsecutorSelectionUsersQuery,
          ]}
          addTypename={false}
        >
          <FeatureContext.Provider value={{ features: [], isLoading: false }}>
            <UserContextWrapper userRole={UserRole.PUBLIC_PROSECUTOR_STAFF}>
              <IntlProviderWrapper>
                <FormContextWrapper
                  theCase={{
                    ...mockCase(CaseType.INDICTMENT),
                    state: CaseState.COMPLETED,
                    indictmentRulingDecision:
                      CaseIndictmentRulingDecision.RULING,
                    defendants: [
                      { id: 'defendant_id', name: 'Gervi Sakborningur' },
                    ],
                    verdictAppealCase: {
                      id: 'verdict_appeal_case_id',
                      appealState,
                      appealEventLogs: [],
                      appealConclusion: conclusion,
                    },
                  }}
                >
                  <Overview />
                </FormContextWrapper>
              </IntlProviderWrapper>
            </UserContextWrapper>
          </FeatureContext.Provider>
        </MockedProvider>,
      )

    it('shows them once the verdict appeal is completed', async () => {
      renderWithVerdictAppeal(AppealCaseState.COMPLETED)

      expect(await screen.findByText('Dómsorð Landsréttar')).toBeInTheDocument()
      expect(screen.getByText(conclusion)).toBeInTheDocument()
    })

    it('does not show them before the verdict appeal is completed', async () => {
      renderWithVerdictAppeal(AppealCaseState.READY_TO_COMPLETE)

      await screen.findAllByTestId('verdictTimelineCard')
      expect(screen.queryByText('Dómsorð Landsréttar')).not.toBeInTheDocument()
      expect(screen.queryByText(conclusion)).not.toBeInTheDocument()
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
      isLoadingFeatures = false,
      userRole = UserRole.PUBLIC_PROSECUTOR_STAFF,
      extraMocks = [],
    }: {
      theCase: WorkingCase
      features?: Feature[]
      isLoadingFeatures?: boolean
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
          <FeatureContext.Provider
            value={{ features, isLoading: isLoadingFeatures }}
          >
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

    it('keeps the confirm button off the page until feature flags have loaded', () => {
      renderOverview({
        theCase: completedCase(),
        isLoadingFeatures: true,
      })

      expect(document.querySelector(`.${skeleton}`)).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Staðfesta ákvörðun' }),
      ).not.toBeInTheDocument()
    })

    it('lets staff choose how the Landsréttur verdict is served', async () => {
      renderOverview({ theCase: completedCase() })

      expect(
        await screen.findByRole('radio', {
          name: 'Birta skal dómfellda dóminn',
        }),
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

    it('lays the defendant stance out like the district-court choice', async () => {
      renderOverview({
        theCase: completedCase([
          {
            id: 'appeal_verdict_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
          },
        ]),
      })

      const accepts = await screen.findByRole('radio', {
        name: 'Dómfelldi unir',
      })
      const postpones = screen.getByRole('radio', {
        name: 'Dómfelldi tekur áfrýjunarfrest',
      })
      const group = accepts.closest('fieldset')

      expect(group).toContainElement(postpones)
      expect(group).toHaveClass(gridRow)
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
        screen.getByRole('checkbox', {
          name: 'Upplýsingar um áfrýjun til Hæstaréttar og áfrýjunarfresti',
        }),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('checkbox', {
          name: 'Leiðbeiningar um endurupptöku útivistarmála',
        }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('checkbox', {
          name: 'Upplýsingar um áfrýjun til Landsréttar og áfrýjunarfresti',
        }),
      ).not.toBeInTheDocument()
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
            serviceDecisionConfirmedDate: '2026-08-17T10:05:00.000Z',
            externalPoliceDocumentId: 'police_document_id',
          },
        ]),
      })

      expect(
        await screen.findByRole('radio', {
          name: 'Birta skal dómfellda dóminn',
        }),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Staðfesta ákvörðun' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Leiðrétta ákvörðun' }),
      ).not.toBeInTheDocument()
    })

    it('still offers correcting for defendants who are not yet with the police', async () => {
      const theCase = completedCase()
      theCase.defendants = [
        {
          id: 'defendant_with_police',
          name: 'Already With Police',
          nationalId: '0000000001',
          appealVerdicts: [
            {
              id: 'appeal_verdict_police',
              defendantId: 'defendant_with_police',
              serviceRequirement: ServiceRequirement.REQUIRED,
              sentToServiceDate: '2026-08-17T10:00:00.000Z',
              serviceDecisionConfirmedDate: '2026-08-17T10:05:00.000Z',
              externalPoliceDocumentId: 'police_document_id',
            },
          ],
        },
        {
          id: 'defendant_correctable',
          name: 'Still Correctable',
          nationalId: '0000000002',
          appealVerdicts: [
            {
              id: 'appeal_verdict_correctable',
              defendantId: 'defendant_correctable',
              serviceRequirement: ServiceRequirement.NOT_REQUIRED,
              sentToServiceDate: '2026-08-17T10:00:00.000Z',
              serviceDecisionConfirmedDate: '2026-08-17T10:05:00.000Z',
            },
          ],
        },
      ]
      theCase.verdictAppealCase = {
        id: 'verdict_appeal_case_id',
        appealState: AppealCaseState.COMPLETED,
        appealConclusion: 'Hinn áfrýjaði dómur skal vera óraskaður.',
        appealEventLogs: [
          {
            id: 'appealed_event_police',
            eventType: AppealEventType.APPEALED,
            userRole: UserRole.DEFENDER,
            defendantId: 'defendant_with_police',
            created: '2026-08-16T13:34:00.000Z',
          },
          {
            id: 'appealed_event_correctable',
            eventType: AppealEventType.APPEALED,
            userRole: UserRole.DEFENDER,
            defendantId: 'defendant_correctable',
            created: '2026-08-16T13:35:00.000Z',
          },
        ],
      }

      renderOverview({ theCase })

      expect(
        await screen.findByRole('button', { name: 'Leiðrétta ákvörðun' }),
      ).toBeInTheDocument()
    })

    it('offers correcting a decision that is not yet with the police', async () => {
      renderOverview({
        theCase: completedCase([
          {
            id: 'appeal_verdict_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.REQUIRED,
            sentToServiceDate: '2026-08-17T10:00:00.000Z',
            serviceDecisionConfirmedDate: '2026-08-17T10:05:00.000Z',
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
        serviceDecisionConfirmedDate: null,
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
        screen.queryByRole('radio', {
          name: 'Birta skal dómfellda dóminn',
        }),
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
        screen.queryByRole('radio', {
          name: 'Birta skal dómfellda dóminn',
        }),
      ).not.toBeInTheDocument()
    })

    it('does not let users outside the public prosecution office edit', async () => {
      renderOverview({
        theCase: completedCase(),
        userRole: UserRole.PROSECUTOR,
      })

      expect(
        await screen.findByRole('radio', {
          name: 'Birta skal dómfellda dóminn',
        }),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Staðfesta ákvörðun' }),
      ).not.toBeInTheDocument()
    })

    it('saves a radio choice and confirms a REQUIRED decision', async () => {
      const user = userEvent.setup()
      const updatedAppealVerdict = {
        id: 'appeal_verdict_id',
        caseId: 'test_id',
        defendantId: 'defendant_id',
        serviceRequirement: ServiceRequirement.REQUIRED,
        serviceStatus: null,
        serviceDate: null,
        sentToServiceDate: null,
        externalPoliceDocumentId: null,
        appealDecision: null,
        serviceInformationForDefendant: null,
        servedBy: null,
        comment: null,
        serviceDecisionConfirmedDate: null,
      }
      const confirmedAppealVerdict = {
        ...updatedAppealVerdict,
        sentToServiceDate: '2026-08-17T10:00:00.000Z',
        serviceDecisionConfirmedDate: '2026-08-17T10:05:00.000Z',
      }

      renderOverview({
        theCase: completedCase(),
        extraMocks: [
          {
            request: {
              query: UpdateAppealVerdictDocument,
              variables: {
                input: {
                  caseId: 'test_id',
                  defendantId: 'defendant_id',
                  serviceRequirement: ServiceRequirement.REQUIRED,
                },
              },
            },
            result: { data: { updateAppealVerdict: updatedAppealVerdict } },
          },
          {
            request: {
              query: ConfirmAppealVerdictServiceDecisionDocument,
              variables: { input: { caseId: 'test_id' } },
            },
            result: {
              data: {
                confirmAppealVerdictServiceDecision: [confirmedAppealVerdict],
              },
            },
          },
        ],
      })

      await user.click(
        await screen.findByRole('radio', {
          name: 'Birta skal dómfellda dóminn',
        }),
      )

      expect(
        await screen.findByRole('button', { name: 'Staðfesta ákvörðun' }),
      ).toBeEnabled()

      await user.click(
        screen.getByRole('button', { name: 'Staðfesta ákvörðun' }),
      )
      await user.click(await screen.findByRole('button', { name: 'Staðfesta' }))

      expect(
        await screen.findByRole('button', { name: 'Leiðrétta ákvörðun' }),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Staðfesta ákvörðun' }),
      ).not.toBeInTheDocument()
    })

    it('unlocks radios with correct-decision so staff can change the decision', async () => {
      const user = userEvent.setup()
      const correctedAppealVerdict = {
        id: 'appeal_verdict_id',
        caseId: 'test_id',
        defendantId: 'defendant_id',
        serviceRequirement: ServiceRequirement.NOT_REQUIRED,
        serviceStatus: null,
        serviceDate: null,
        sentToServiceDate: null,
        externalPoliceDocumentId: null,
        appealDecision: null,
        serviceInformationForDefendant: null,
        servedBy: null,
        comment: null,
        serviceDecisionConfirmedDate: null,
      }
      const updateResult = jest.fn(() => ({
        data: { updateAppealVerdict: correctedAppealVerdict },
      }))

      renderOverview({
        theCase: completedCase([
          {
            id: 'appeal_verdict_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.REQUIRED,
            sentToServiceDate: '2026-08-17T10:00:00.000Z',
            serviceDecisionConfirmedDate: '2026-08-17T10:05:00.000Z',
          },
        ]),
        extraMocks: [
          {
            request: {
              query: ClearAppealVerdictServiceDecisionConfirmationDocument,
              variables: { input: { caseId: 'test_id' } },
            },
            result: {
              data: {
                clearAppealVerdictServiceDecisionConfirmation: [
                  {
                    id: 'appeal_verdict_id',
                    caseId: 'test_id',
                    defendantId: 'defendant_id',
                    serviceRequirement: ServiceRequirement.REQUIRED,
                    serviceStatus: null,
                    serviceDate: null,
                    sentToServiceDate: '2026-08-17T10:00:00.000Z',
                    serviceDecisionConfirmedDate: null,
                    externalPoliceDocumentId: null,
                    appealDecision: null,
                    serviceInformationForDefendant: null,
                    servedBy: null,
                    comment: null,
                  },
                ],
              },
            },
          },
          {
            request: {
              query: UpdateAppealVerdictDocument,
              variables: {
                input: {
                  caseId: 'test_id',
                  defendantId: 'defendant_id',
                  serviceRequirement: ServiceRequirement.NOT_REQUIRED,
                },
              },
            },
            result: updateResult,
          },
        ],
      })

      await user.click(
        await screen.findByRole('button', { name: 'Leiðrétta ákvörðun' }),
      )

      const notRequiredRadio = screen.getByRole('radio', {
        name: 'Birting dóms ekki þörf',
      })
      expect(notRequiredRadio).toBeEnabled()

      await user.click(notRequiredRadio)

      await waitFor(() => expect(updateResult).toHaveBeenCalled())
      await waitFor(() => {
        expect(notRequiredRadio).toBeChecked()
      })
    })

    it('lets staff change the information for the defendant after correcting', async () => {
      const user = userEvent.setup()
      const fines = InformationForDefendant.FINES_AND_COSTS
      const driving = InformationForDefendant.DRIVING_RIGHTS_REVOKED_TRANSLATION
      const updateResult = jest.fn(() => ({
        data: {
          updateAppealVerdict: {
            id: 'appeal_verdict_id',
            caseId: 'test_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.REQUIRED,
            serviceStatus: null,
            serviceDate: null,
            sentToServiceDate: null,
            serviceDecisionConfirmedDate: null,
            externalPoliceDocumentId: null,
            appealDecision: null,
            serviceInformationForDefendant: [fines, driving],
            servedBy: null,
            comment: null,
          },
        },
      }))

      renderOverview({
        theCase: completedCase([
          {
            id: 'appeal_verdict_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.REQUIRED,
            sentToServiceDate: '2026-08-17T10:00:00.000Z',
            serviceDecisionConfirmedDate: '2026-08-17T10:05:00.000Z',
            serviceInformationForDefendant: [fines],
          },
        ]),
        extraMocks: [
          {
            request: {
              query: ClearAppealVerdictServiceDecisionConfirmationDocument,
              variables: { input: { caseId: 'test_id' } },
            },
            result: {
              data: {
                clearAppealVerdictServiceDecisionConfirmation: [
                  {
                    id: 'appeal_verdict_id',
                    caseId: 'test_id',
                    defendantId: 'defendant_id',
                    serviceRequirement: ServiceRequirement.REQUIRED,
                    serviceStatus: null,
                    serviceDate: null,
                    sentToServiceDate: null,
                    serviceDecisionConfirmedDate: null,
                    externalPoliceDocumentId: null,
                    appealDecision: null,
                    serviceInformationForDefendant: [fines],
                    servedBy: null,
                    comment: null,
                  },
                ],
              },
            },
          },
          {
            request: {
              query: UpdateAppealVerdictDocument,
              variables: {
                input: {
                  caseId: 'test_id',
                  defendantId: 'defendant_id',
                  serviceRequirement: ServiceRequirement.REQUIRED,
                  serviceInformationForDefendant: [fines, driving],
                },
              },
            },
            result: updateResult,
          },
        ],
      })

      const drivingCheckbox = await screen.findByRole('checkbox', {
        name: 'Þýðing sviptingar ökuréttinda',
      })
      expect(drivingCheckbox).toBeDisabled()

      await user.click(
        await screen.findByRole('button', { name: 'Leiðrétta ákvörðun' }),
      )

      await waitFor(() => expect(drivingCheckbox).toBeEnabled())
      await user.click(drivingCheckbox)

      await waitFor(() => expect(updateResult).toHaveBeenCalled())
      await waitFor(() => expect(drivingCheckbox).toBeChecked())
    })

    it('keeps the decision unlocked when confirmation fails', async () => {
      const user = userEvent.setup()
      const confirmResult = jest.fn(() => ({
        errors: [new GraphQLError('confirm failed')],
      }))

      renderOverview({
        theCase: completedCase([
          {
            id: 'appeal_verdict_id',
            defendantId: 'defendant_id',
            serviceRequirement: ServiceRequirement.REQUIRED,
          },
        ]),
        extraMocks: [
          {
            request: {
              query: ConfirmAppealVerdictServiceDecisionDocument,
              variables: { input: { caseId: 'test_id' } },
            },
            result: confirmResult,
          },
        ],
      })

      await user.click(
        await screen.findByRole('button', { name: 'Staðfesta ákvörðun' }),
      )
      await user.click(await screen.findByRole('button', { name: 'Staðfesta' }))

      await waitFor(() => expect(confirmResult).toHaveBeenCalled())
      expect(
        await screen.findByRole('button', { name: 'Staðfesta ákvörðun' }),
      ).toBeEnabled()
      expect(
        screen.queryByRole('button', { name: 'Leiðrétta ákvörðun' }),
      ).not.toBeInTheDocument()
    })
  })
})
