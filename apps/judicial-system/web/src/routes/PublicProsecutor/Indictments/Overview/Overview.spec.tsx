import addDays from 'date-fns/addDays'
import { MockedProvider } from '@apollo/client/testing'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { formatDate } from '@island.is/judicial-system/formatters'
import { Feature } from '@island.is/judicial-system/types'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import { FeatureContext } from '@island.is/judicial-system-web/src/components'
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
  VerdictAppealDecision,
  VerdictServiceStatus,
} from '@island.is/judicial-system-web/src/graphql/schema'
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
          <UserContextWrapper userRole={UserRole.PUBLIC_PROSECUTOR_STAFF}>
            <IntlProviderWrapper>
              <FormContextWrapper
                theCase={{
                  ...mockCase(CaseType.INDICTMENT),
                  state: CaseState.COMPLETED,
                  indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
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

  describe('once the court of appeals has ruled', () => {
    const serviceDate = addDays(new Date(), -40).toISOString()
    const appealRulingDate = new Date().toISOString()

    const servedVerdict = (defendantId: string) => ({
      id: `${defendantId}_verdict`,
      caseId: 'test_id',
      defendantId,
      serviceRequirement: ServiceRequirement.REQUIRED,
      serviceStatus: VerdictServiceStatus.IN_PERSON,
      serviceDate,
      appealDecision: VerdictAppealDecision.POSTPONE,
    })

    const theCase = ({
      appealState = AppealCaseState.COMPLETED,
      isRegisteredInPoliceSystem = false,
    }: {
      appealState?: AppealCaseState
      isRegisteredInPoliceSystem?: boolean
    } = {}): WorkingCase => ({
      ...mockCase(CaseType.INDICTMENT),
      state: CaseState.COMPLETED,
      indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
      defendants: [
        {
          id: 'appellant_id',
          name: 'Ari Prófsson',
          verdict: servedVerdict('appellant_id'),
          publicProsecutorIsRegisteredInPoliceSystem:
            isRegisteredInPoliceSystem,
        },
        {
          id: 'co_defendant_id',
          name: 'Bára Prófsdóttir',
          verdict: servedVerdict('co_defendant_id'),
        },
      ],
      verdictAppealCase: {
        id: 'verdict_appeal_case_id',
        appealState,
        appealRulingDate,
        appealEventLogs: [
          {
            id: 'appealed_event_id',
            created: addDays(new Date(), -30).toISOString(),
            eventType: AppealEventType.APPEALED,
            defendantId: 'appellant_id',
            userRole: UserRole.DEFENDER,
          },
        ],
        appealSummonses: [
          {
            id: 'summons_id',
            services: [
              {
                id: 'summons_service_id',
                defendantId: 'appellant_id',
                sentToServiceDate: serviceDate,
                serviceStatus: VerdictServiceStatus.IN_PERSON,
                serviceDate,
              },
            ],
          },
        ],
      },
    })

    const renderOverview = (
      workingCase: WorkingCase,
      features: Feature[] = [Feature.INDICTMENT_APPEAL],
    ) =>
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
                <FormContextWrapper theCase={workingCase}>
                  <Overview />
                </FormContextWrapper>
              </IntlProviderWrapper>
            </UserContextWrapper>
          </FeatureContext.Provider>
        </MockedProvider>,
      )

    const districtCardOf = async (name: string) => {
      const cards = await screen.findAllByTestId('verdictTimelineCard')
      const card = cards.find((candidate) =>
        within(candidate).queryByText(name),
      )

      if (!card) {
        throw new Error(`No district court card for ${name}`)
      }

      return card
    }

    const expectOldView = async () => {
      expect(
        await screen.findByText('Áfrýjunarstefna birt – Ari Prófsson'),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Dómur birtur - Ari Prófsson'),
      ).toBeInTheDocument()
      expect(screen.queryByText('Dómur Landsréttar')).not.toBeInTheDocument()
      expect(
        screen.queryByTestId('courtOfAppealsVerdictCard'),
      ).not.toBeInTheDocument()
      expect(screen.getAllByTestId('verdictTimelineCard')).toHaveLength(2)
      expect(
        screen.queryByRole('button', {
          name: 'Sýna dóm héraðsdóms fyrir Ari Prófsson',
        }),
      ).not.toBeInTheDocument()
    }

    it('drops the summons banners and the district banner of the appellant', async () => {
      renderOverview(theCase())

      await screen.findByTestId('courtOfAppealsVerdictCard')
      expect(
        screen.queryByText('Áfrýjunarstefna birt – Ari Prófsson'),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByText('Dómur birtur - Ari Prófsson'),
      ).not.toBeInTheDocument()
    })

    it('shows the court of appeals verdict with the prosecution appeal deadline', async () => {
      renderOverview(theCase())

      const card = await screen.findByTestId('courtOfAppealsVerdictCard')

      expect(within(card).getByText('Ari Prófsson')).toBeInTheDocument()
      expect(within(card).getByText('Dómur Landsréttar')).toBeInTheDocument()
      expect(
        within(card).getByText(
          `• Áfrýjunarfrestur ákæruvalds: ${formatDate(
            addDays(new Date(appealRulingDate), 28),
          )}`,
        ),
      ).toBeInTheDocument()
    })

    it('offers the enforcement actions and none about the district verdict', async () => {
      renderOverview(theCase())

      await userEvent.click(
        await screen.findByRole('button', {
          name: 'Valmynd fyrir Ari Prófsson',
        }),
      )

      expect(await screen.findByText('Skráð í LÖKE')).toBeInTheDocument()
      expect(screen.getByText('Ljúka máli án fullnustu')).toBeInTheDocument()
      expect(screen.getByText('Skrá sýknudóm')).toBeInTheDocument()
      expect(screen.getByText('Skrá áfrýjunarleyfi')).toBeInTheDocument()
      expect(screen.queryByText('Senda til fullnustu')).not.toBeInTheDocument()
      expect(
        screen.queryByText('Skrá áfrýjun dómfellda'),
      ).not.toBeInTheDocument()
      expect(screen.queryByText('Afturkalla áfrýjun')).not.toBeInTheDocument()
    })

    const withAppellant = (
      workingCase: WorkingCase,
      update: (
        appellant: NonNullable<WorkingCase['defendants']>[number],
      ) => NonNullable<WorkingCase['defendants']>[number],
    ): WorkingCase => ({
      ...workingCase,
      defendants: workingCase.defendants?.map((defendant) =>
        defendant.id === 'appellant_id' ? update(defendant) : defendant,
      ),
    })

    it('offers to remove an acquittal registered on the court of appeals verdict', async () => {
      renderOverview(
        withAppellant(theCase(), (appellant) => ({
          ...appellant,
          appealVerdicts: [
            {
              id: 'appeal_verdict_id',
              defendantId: 'appellant_id',
              isAcquittedByPublicProsecutionOffice: true,
            },
          ],
        })),
      )

      await userEvent.click(
        await screen.findByRole('button', {
          name: 'Valmynd fyrir Ari Prófsson',
        }),
      )

      expect(await screen.findByText('Afskrá sýknudóm')).toBeInTheDocument()
      expect(screen.queryByText('Skrá áfrýjunarleyfi')).not.toBeInTheDocument()
    })

    it('ignores an acquittal registered on the district court verdict', async () => {
      renderOverview(
        withAppellant(theCase(), (appellant) => ({
          ...appellant,
          verdict: {
            ...appellant.verdict,
            id: appellant.verdict?.id ?? 'verdict_id',
            isAcquittedByPublicProsecutionOffice: true,
          },
        })),
      )

      await userEvent.click(
        await screen.findByRole('button', {
          name: 'Valmynd fyrir Ari Prófsson',
        }),
      )

      expect(await screen.findByText('Skrá sýknudóm')).toBeInTheDocument()
      expect(screen.getByText('Skrá áfrýjunarleyfi')).toBeInTheDocument()
    })

    it('marks the verdict registered in LÖKE', async () => {
      renderOverview(theCase({ isRegisteredInPoliceSystem: true }))

      const card = await screen.findByTestId('courtOfAppealsVerdictCard')

      expect(
        within(card).getByTestId('registeredInPoliceSystemCheckmark'),
      ).toBeInTheDocument()

      await userEvent.click(
        screen.getByRole('button', { name: 'Valmynd fyrir Ari Prófsson' }),
      )

      expect(await screen.findByText('Afskrá í LÖKE')).toBeInTheDocument()
    })

    it('leaves the checkmark out until the verdict is registered in LÖKE', async () => {
      renderOverview(theCase())

      const card = await screen.findByTestId('courtOfAppealsVerdictCard')

      expect(
        within(card).queryByTestId('registeredInPoliceSystemCheckmark'),
      ).not.toBeInTheDocument()
    })

    it('shows the district court verdict of the appellant collapsed, read only', async () => {
      renderOverview(theCase())

      const card = await districtCardOf('Ari Prófsson')
      const toggle = within(card).getByRole('button', {
        name: 'Sýna dóm héraðsdóms fyrir Ari Prófsson',
      })

      expect(within(card).getByText('Dómur héraðsdóms')).toBeInTheDocument()
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      expect(
        within(card).queryByText(`• Dómur birtur ${formatDate(serviceDate)}`),
      ).not.toBeInTheDocument()
      expect(
        within(card).queryByRole('button', { name: /Valmynd/ }),
      ).not.toBeInTheDocument()

      await userEvent.click(toggle)

      expect(
        await within(card).findByText(
          `• Dómur birtur ${formatDate(serviceDate)}`,
        ),
      ).toBeInTheDocument()
      expect(
        within(card).getByText('• Afstaða dómfellda: Tekur áfrýjunarfrest'),
      ).toBeInTheDocument()
      expect(
        within(card).getByRole('button', {
          name: 'Fela dóm héraðsdóms fyrir Ari Prófsson',
        }),
      ).toHaveAttribute('aria-expanded', 'true')
      expect(
        within(card).queryByText('Afstaða dómfellda til dóms'),
      ).not.toBeInTheDocument()
    })

    it('puts the court of appeals verdict above the district court verdict', async () => {
      renderOverview(theCase())

      const appealsCard = await screen.findByTestId('courtOfAppealsVerdictCard')
      const districtCard = await districtCardOf('Ari Prófsson')

      expect(
        appealsCard.compareDocumentPosition(districtCard) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })

    it('keeps the district card and banner of a co-defendant who did not appeal', async () => {
      renderOverview(theCase())

      const card = await districtCardOf('Bára Prófsdóttir')

      expect(screen.getAllByTestId('courtOfAppealsVerdictCard')).toHaveLength(1)
      expect(within(card).getByText('Dómur')).toBeInTheDocument()
      expect(
        within(card).getByRole('button', {
          name: 'Valmynd fyrir Bára Prófsdóttir',
        }),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Dómur birtur - Bára Prófsdóttir'),
      ).toBeInTheDocument()
    })

    it('shows the old view before the ruling is released', async () => {
      renderOverview(
        theCase({ appealState: AppealCaseState.READY_TO_COMPLETE }),
      )

      await expectOldView()
    })

    it('shows the old view while the feature is hidden', async () => {
      renderOverview(theCase(), [])

      await expectOldView()
    })
  })
})
