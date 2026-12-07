import faker from 'faker'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { Feature } from '@island.is/judicial-system/types'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import { FeatureContext } from '@island.is/judicial-system-web/src/components/FeatureProvider/FeatureProvider'
import { UserContext } from '@island.is/judicial-system-web/src/components/UserProvider/UserProvider'
import type {
  Defendant,
  User,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  AppealCaseState,
  AppealCaseTransition,
  AppealEventType,
  CaseIndictmentRulingDecision,
  CaseState,
  CaseType,
  InstitutionType,
  ServiceRequirement,
  UserRole,
  VerdictAppealDecision,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  mockCase,
  mockUser,
} from '@island.is/judicial-system-web/src/utils/mocks'
import {
  ApolloProviderWrapper,
  FormContextWrapper,
  IntlProviderWrapper,
} from '@island.is/judicial-system-web/src/utils/testHelpers'
import { toast } from '@island.is/judicial-system-web/src/utils/toast'

import VerdictTimelineCard from './VerdictTimelineCard'

jest.mock(
  '@island.is/judicial-system-web/src/components/DateTime/DateTime',
  () => ({
    __esModule: true,
    default: ({
      name,
      onChange,
    }: {
      name: string
      onChange: (date: Date, valid: boolean) => void
    }) => (
      <div>
        <button
          data-testid={`set-valid-${name}`}
          onClick={() => onChange(new Date('2026-01-01T00:00:00.000Z'), true)}
          type="button"
        >
          set valid date
        </button>
        <button
          data-testid={`set-invalid-${name}`}
          onClick={() => onChange(new Date('2026-01-01T00:00:00.000Z'), false)}
          type="button"
        >
          set invalid date
        </button>
      </div>
    ),
  }),
)

const mockVerdictAppealDecisionChoice = jest.fn(
  ({ disabled }: { disabled: boolean }) => (
    <div data-testid="verdict-appeal-choice">{`disabled:${disabled}`}</div>
  ),
)

jest.mock(
  '@island.is/judicial-system-web/src/components/VerdictAppealDecisionChoice/VerdictAppealDecisionChoice',
  () => ({
    __esModule: true,
    default: (props: { disabled: boolean }) =>
      mockVerdictAppealDecisionChoice(props),
  }),
)

const mockUpdateDefendant = jest.fn()
const mockSetAndSendDefendantToServer = jest.fn()

jest.mock('../../../utils/hooks/useDefendants', () => ({
  __esModule: true,
  default: () => ({
    updateDefendant: mockUpdateDefendant,
    setAndSendDefendantToServer: mockSetAndSendDefendantToServer,
    isUpdatingDefendant: false,
  }),
}))

const mockTransitionAppealCase = jest.fn()

jest.mock('../../../utils/hooks/useAppealCase', () => ({
  __esModule: true,
  default: () => ({
    transitionAppealCase: mockTransitionAppealCase,
    isTransitioningAppealCase: false,
  }),
}))

const mockSetAndSendAppealVerdictAcquittalToServer = jest.fn()

jest.mock('../../../utils/hooks/useAppealVerdict', () => ({
  __esModule: true,
  default: () => ({
    setAndSendAppealVerdictAcquittalToServer:
      mockSetAndSendAppealVerdictAcquittalToServer,
  }),
}))

const mockPush = jest.fn()

jest.mock('next/router', () => ({
  useRouter() {
    return {
      pathname: '',
      query: {
        id: 'test_id',
      },
      push: mockPush,
    }
  },
}))

window.scrollTo = jest.fn()

describe('VerdictTimelineCard', () => {
  const name = faker.name.firstName()
  const rulingDate = new Date().toISOString()
  const toastErrorSpy = jest.spyOn(toast, 'error').mockImplementation(jest.fn())

  const mockDefendant: Defendant = {
    name,
    id: faker.datatype.uuid(),
  }

  const renderComponent = (
    defendant: Defendant,
    indictmentRulingDecision = CaseIndictmentRulingDecision.RULING,
    canDefendantAppealVerdict = true,
    {
      features = [] as Feature[],
      caseOverrides = {} as Partial<WorkingCase>,
      user = mockUser(UserRole.PUBLIC_PROSECUTOR_STAFF) as User,
      variant = 'default' as 'default' | 'collapsedReadOnly',
    } = {},
  ) => {
    return render(
      <IntlProviderWrapper>
        <ApolloProviderWrapper>
          <FeatureContext.Provider value={{ features, isLoading: false }}>
            <UserContext.Provider value={{ user }}>
              <FormContextWrapper
                theCase={{
                  ...mockCase(CaseType.INDICTMENT),
                  indictmentRulingDecision,
                  defendants: [defendant],
                  rulingDate,
                  ...caseOverrides,
                }}
              >
                <VerdictTimelineCard
                  defendant={defendant}
                  canDefendantAppealVerdict={canDefendantAppealVerdict}
                  variant={variant}
                />
                {/* Modals portal into this container, normally supplied by PageLayout */}
                <div id="modal" />
              </FormContextWrapper>
            </UserContext.Provider>
          </FeatureContext.Provider>
        </ApolloProviderWrapper>
      </IntlProviderWrapper>,
    )
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders correctly when ruling decision is FINE', async () => {
    renderComponent(mockDefendant, CaseIndictmentRulingDecision.FINE, false)

    expect(await screen.findByText(name)).toBeInTheDocument()
    expect(await screen.findByText('Viðurlagaákvörðun')).toBeInTheDocument()
    expect(
      screen.queryByTestId('set-valid-defendantAppealDate'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('set-valid-defendantServiceDate'),
    ).not.toBeInTheDocument()
  })

  it('renders correctly when ruling decision is RULING', async () => {
    renderComponent(mockDefendant)

    expect(await screen.findByText(name)).toBeInTheDocument()
    expect(await screen.findByText('Dómur')).toBeInTheDocument()
  })

  it('shows the Landsréttur service decision on the card once confirmed', async () => {
    const defendant = {
      ...mockDefendant,
      appealVerdicts: [
        {
          id: 'appeal_verdict_id',
          defendantId: mockDefendant.id,
          serviceRequirement: ServiceRequirement.REQUIRED,
          serviceDecisionConfirmedDate: '2026-08-17T10:05:00.000Z',
        },
      ],
    } as Defendant

    renderComponent(defendant)

    expect(
      await screen.findByText(
        '• Dómur Landsréttar: Birta skal dómfellda dóminn',
      ),
    ).toBeInTheDocument()
  })

  it('shows the confirmed Landsréttur service decision to public prosecutors', async () => {
    const defendant = {
      ...mockDefendant,
      appealVerdicts: [
        {
          id: 'appeal_verdict_id',
          defendantId: mockDefendant.id,
          serviceRequirement: ServiceRequirement.REQUIRED,
          serviceDecisionConfirmedDate: '2026-08-17T10:05:00.000Z',
        },
      ],
    } as Defendant
    const publicProsecutor = {
      ...mockUser(UserRole.PROSECUTOR),
      institution: {
        ...mockUser(UserRole.PUBLIC_PROSECUTOR_STAFF).institution,
      },
    } as User

    renderComponent(defendant, CaseIndictmentRulingDecision.RULING, true, {
      user: publicProsecutor,
    })

    expect(
      await screen.findByText(
        '• Dómur Landsréttar: Birta skal dómfellda dóminn',
      ),
    ).toBeInTheDocument()
  })

  it('hides an unconfirmed Landsréttur service decision from the card', async () => {
    const defendant = {
      ...mockDefendant,
      appealVerdicts: [
        {
          id: 'appeal_verdict_id',
          defendantId: mockDefendant.id,
          serviceRequirement: ServiceRequirement.REQUIRED,
        },
      ],
    } as Defendant

    renderComponent(defendant)

    expect(await screen.findByText(name)).toBeInTheDocument()
    expect(
      screen.queryByText('• Dómur Landsréttar: Birta skal dómfellda dóminn'),
    ).not.toBeInTheDocument()
  })

  it('hides the confirmed Landsréttur service decision from defenders', async () => {
    const defendant = {
      ...mockDefendant,
      appealVerdicts: [
        {
          id: 'appeal_verdict_id',
          defendantId: mockDefendant.id,
          serviceRequirement: ServiceRequirement.REQUIRED,
          serviceDecisionConfirmedDate: '2026-08-17T10:05:00.000Z',
        },
      ],
    } as Defendant

    renderComponent(defendant, CaseIndictmentRulingDecision.RULING, true, {
      user: mockUser(UserRole.DEFENDER) as User,
    })

    expect(await screen.findByText(name)).toBeInTheDocument()
    expect(
      screen.queryByText('• Dómur Landsréttar: Birta skal dómfellda dóminn'),
    ).not.toBeInTheDocument()
  })

  it('shows appeal and service date pickers when conditions are met', async () => {
    const defendant = {
      ...mockDefendant,
      verdict: {
        serviceRequirement: 'REQUIRED',
      },
    } as Defendant

    renderComponent(defendant)

    expect(
      await screen.findByTestId('set-valid-defendantAppealDate'),
    ).toBeInTheDocument()
    expect(
      await screen.findByTestId('set-valid-defendantServiceDate'),
    ).toBeInTheDocument()
  })

  it('hides date pickers when defendant is sent to prison admin', async () => {
    const defendant = {
      ...mockDefendant,
      isSentToPrisonAdmin: true,
      verdict: {
        serviceRequirement: 'REQUIRED',
      },
    } as Defendant

    renderComponent(defendant)

    expect(await screen.findByText(name)).toBeInTheDocument()
    expect(
      screen.queryByTestId('set-valid-defendantAppealDate'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('set-valid-defendantServiceDate'),
    ).not.toBeInTheDocument()
  })

  it('hides date pickers when defendant case is closed without enforcement', async () => {
    const defendant = {
      ...mockDefendant,
      isClosedWithoutEnforcement: true,
      verdict: {
        serviceRequirement: 'REQUIRED',
      },
    } as Defendant

    renderComponent(defendant)

    expect(await screen.findByText(name)).toBeInTheDocument()
    expect(
      screen.queryByTestId('set-valid-defendantAppealDate'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('set-valid-defendantServiceDate'),
    ).not.toBeInTheDocument()
  })

  describe('enforcement bullets', () => {
    const sentDefendant = {
      ...mockDefendant,
      isSentToPrisonAdmin: true,
      sentToPrisonAdminDate: new Date().toISOString(),
      verdict: { serviceRequirement: ServiceRequirement.NOT_REQUIRED },
    } as Defendant
    const closedDefendant = {
      ...mockDefendant,
      isClosedWithoutEnforcement: true,
      closedWithoutEnforcementDate: new Date().toISOString(),
      verdict: { serviceRequirement: ServiceRequirement.NOT_REQUIRED },
    } as Defendant

    it('shows the enforcement on the district court card', async () => {
      const { unmount } = renderComponent(sentDefendant)

      expect(
        await screen.findByText(/Sent til fullnustu \d/),
      ).toBeInTheDocument()

      unmount()
      renderComponent(closedDefendant)

      expect(
        await screen.findByText(/Máli lokið án fullnustu \d/),
      ).toBeInTheDocument()
    })

    it.each([
      ['sent for enforcement', sentDefendant, /Sent til fullnustu \d/],
      [
        'closed without enforcement',
        closedDefendant,
        /Máli lokið án fullnustu/,
      ],
    ])(
      'leaves out %s on the read-only card below the Court of Appeals verdict',
      async (_, defendant, text) => {
        renderComponent(defendant, undefined, true, {
          variant: 'collapsedReadOnly',
        })

        await userEvent.click(
          await screen.findByRole('button', {
            name: `Sýna dóm héraðsdóms fyrir ${name}`,
          }),
        )

        expect(
          await screen.findByText(/Birting dóms ekki þörf/),
        ).toBeInTheDocument()
        expect(screen.queryByText(text)).not.toBeInTheDocument()
      },
    )
  })

  it('shows the stance of a defendant present at the ruling on the read-only card', async () => {
    renderComponent(
      {
        ...mockDefendant,
        verdict: {
          serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
          appealDecision: VerdictAppealDecision.ACCEPT,
        },
      } as Defendant,
      undefined,
      true,
      { variant: 'collapsedReadOnly' },
    )

    await userEvent.click(
      await screen.findByRole('button', {
        name: `Sýna dóm héraðsdóms fyrir ${name}`,
      }),
    )

    expect(await screen.findByText(/Afstaða dómfellda:/)).toBeInTheDocument()
  })

  it('opens a confirmation modal from the close without enforcement menu item', async () => {
    renderComponent(mockDefendant)

    await userEvent.click(
      await screen.findByRole('button', { name: `Valmynd fyrir ${name}` }),
    )
    await userEvent.click(await screen.findByText('Ljúka máli án fullnustu'))

    expect(
      await screen.findByText(
        (content) =>
          content.includes('verður lokið án fullnustu gagnvart ákærða') &&
          content.includes('ekki er hægt að afturkalla'),
      ),
    ).toBeInTheDocument()
  })

  it('closes the modal after a successful close without enforcement update', async () => {
    mockUpdateDefendant.mockResolvedValueOnce(true)

    renderComponent(mockDefendant)

    await userEvent.click(
      await screen.findByRole('button', { name: `Valmynd fyrir ${name}` }),
    )
    await userEvent.click(await screen.findByText('Ljúka máli án fullnustu'))
    await userEvent.click(screen.getByRole('button', { name: 'Ljúka máli' }))

    expect(mockUpdateDefendant).toHaveBeenCalledWith({
      caseId: 'test_id',
      defendantId: mockDefendant.id,
      isClosedWithoutEnforcement: true,
    })
    await waitFor(() =>
      expect(
        screen.queryByText((content) =>
          content.includes('verður lokið án fullnustu gagnvart ákærða'),
        ),
      ).not.toBeInTheDocument(),
    )
  })

  it('keeps the modal open when the close without enforcement update fails', async () => {
    mockUpdateDefendant.mockResolvedValueOnce(false)

    renderComponent(mockDefendant)

    await userEvent.click(
      await screen.findByRole('button', { name: `Valmynd fyrir ${name}` }),
    )
    await userEvent.click(await screen.findByText('Ljúka máli án fullnustu'))
    await userEvent.click(screen.getByRole('button', { name: 'Ljúka máli' }))

    expect(mockUpdateDefendant).toHaveBeenCalledTimes(1)
    expect(
      await screen.findByText((content) =>
        content.includes('verður lokið án fullnustu gagnvart ákærða'),
      ),
    ).toBeInTheDocument()
  })

  it('hides the close without enforcement menu item when defendant is sent to prison admin', async () => {
    const defendant = {
      ...mockDefendant,
      isSentToPrisonAdmin: true,
    } as Defendant

    renderComponent(defendant)

    await userEvent.click(
      await screen.findByRole('button', { name: `Valmynd fyrir ${name}` }),
    )

    expect(
      screen.queryByText('Ljúka máli án fullnustu'),
    ).not.toBeInTheDocument()
  })

  it('hides the close without enforcement menu item when defendant is already closed', async () => {
    const defendant = {
      ...mockDefendant,
      isClosedWithoutEnforcement: true,
    } as Defendant

    renderComponent(defendant)

    await userEvent.click(
      await screen.findByRole('button', { name: `Valmynd fyrir ${name}` }),
    )

    expect(
      screen.queryByText('Ljúka máli án fullnustu'),
    ).not.toBeInTheDocument()
  })

  // The public prosecution office has to be able to register an appeal that it
  // only hears about after the deadline has run out - see the confirmation
  // below for the case where the appeal itself was late.
  it('shows the appeal date picker after the appeal deadline has expired', async () => {
    const defendant = {
      ...mockDefendant,
      isVerdictAppealDeadlineExpired: true,
      verdictAppealDeadline: '2026-02-01T23:59:59.999Z',
      verdict: {
        serviceRequirement: 'REQUIRED',
      },
    } as Defendant

    renderComponent(defendant)

    expect(
      await screen.findByTestId('set-valid-defendantAppealDate'),
    ).toBeInTheDocument()
  })

  it('registers an appeal date on the last day of the deadline without confirming', async () => {
    // The picker emits 2026-01-01, the last day of this deadline
    const defendant = {
      ...mockDefendant,
      isVerdictAppealDeadlineExpired: true,
      verdictAppealDeadline: '2026-01-01T23:59:59.999Z',
      verdict: {
        serviceRequirement: 'REQUIRED',
      },
    } as Defendant

    renderComponent(defendant)

    await userEvent.click(
      await screen.findByTestId('set-valid-defendantAppealDate'),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Skrá áfrýjun ákærða' }),
    )

    expect(
      screen.queryByText('Áfrýjun eftir að fresti lauk'),
    ).not.toBeInTheDocument()
  })

  it('confirms before registering an appeal date that falls after the deadline', async () => {
    // The picker emits 2026-01-01, the day after this deadline ran out
    const defendant = {
      ...mockDefendant,
      isVerdictAppealDeadlineExpired: true,
      verdictAppealDeadline: '2025-12-31T23:59:59.999Z',
      verdict: {
        serviceRequirement: 'REQUIRED',
      },
    } as Defendant

    renderComponent(defendant)

    await userEvent.click(
      await screen.findByTestId('set-valid-defendantAppealDate'),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Skrá áfrýjun ákærða' }),
    )

    expect(
      await screen.findByText('Áfrýjun eftir að fresti lauk'),
    ).toBeInTheDocument()
  })

  it('renders verdict appeal decision choice only when verdict exists and appeal is allowed', async () => {
    const defendantWithoutVerdict = {
      ...mockDefendant,
      verdict: undefined,
    } as Defendant

    renderComponent(defendantWithoutVerdict, undefined, true)

    expect(await screen.findByText(name)).toBeInTheDocument()
    expect(
      screen.queryByTestId('verdict-appeal-choice'),
    ).not.toBeInTheDocument()

    const defendantWithVerdict = {
      ...mockDefendant,
      verdict: {
        serviceRequirement: 'NOT_REQUIRED',
      },
    } as Defendant

    renderComponent(defendantWithVerdict, undefined, true)

    expect(
      await screen.findByTestId('verdict-appeal-choice'),
    ).toBeInTheDocument()
  })

  it('passes disabled true to verdict appeal decision choice when sent to prison admin', async () => {
    const defendant = {
      ...mockDefendant,
      isSentToPrisonAdmin: true,
      verdict: {
        serviceRequirement: 'NOT_REQUIRED',
      },
    } as Defendant

    renderComponent(defendant)

    expect(
      await screen.findByTestId('verdict-appeal-choice'),
    ).toHaveTextContent('disabled:true')
  })

  it('passes disabled true to verdict appeal decision choice when closed without enforcement', async () => {
    const defendant = {
      ...mockDefendant,
      isClosedWithoutEnforcement: true,
      verdict: {
        serviceRequirement: 'NOT_REQUIRED',
      },
    } as Defendant

    renderComponent(defendant)

    expect(
      await screen.findByTestId('verdict-appeal-choice'),
    ).toHaveTextContent('disabled:true')
  })

  it('shows error when invalid service date is selected', async () => {
    const defendant = {
      ...mockDefendant,
      verdict: {
        serviceRequirement: 'REQUIRED',
      },
    } as Defendant

    renderComponent(defendant)

    await userEvent.click(
      await screen.findByTestId('set-invalid-defendantServiceDate'),
    )

    expect(toastErrorSpy).toHaveBeenCalledTimes(1)
  })

  it('enables service date submit button after valid date selection', async () => {
    const defendant = {
      ...mockDefendant,
      verdict: {
        serviceRequirement: 'REQUIRED',
      },
    } as Defendant

    renderComponent(defendant)

    const submitButton = await screen.findByTestId(
      'button-defendant-service-date',
    )
    expect(submitButton).toBeDisabled()

    await userEvent.click(screen.getByTestId('set-valid-defendantServiceDate'))

    expect(submitButton).toBeEnabled()
  })

  // With verdict appeals on, an appeal that arrives by letter is registered on
  // its own page and becomes an appeal case; the picker that only stamped the
  // verdict goes away.
  describe('registering a verdict appeal', () => {
    const servedDefendant = {
      ...mockDefendant,
      verdict: {
        id: 'verdict_id',
        serviceRequirement: 'REQUIRED',
        serviceDate: '2026-08-01T10:00:00.000Z',
      },
    } as Defendant

    it('offers to register the appeal from the menu instead of the date picker', async () => {
      renderComponent(
        servedDefendant,
        CaseIndictmentRulingDecision.RULING,
        true,
        {
          features: [Feature.INDICTMENT_APPEAL],
          caseOverrides: { state: CaseState.COMPLETED },
        },
      )

      expect(await screen.findByText(name)).toBeInTheDocument()
      expect(
        screen.queryByTestId('set-valid-defendantAppealDate'),
      ).not.toBeInTheDocument()

      await userEvent.click(
        screen.getByRole('button', { name: `Valmynd fyrir ${name}` }),
      )
      await userEvent.click(await screen.findByText('Skrá áfrýjun dómfellda'))

      expect(mockPush).toHaveBeenCalledWith(
        `/rikissaksoknari/akaera/afryjun/${mockCase(CaseType.INDICTMENT).id}/${
          mockDefendant.id
        }`,
      )
    })

    it('keeps the date picker and offers no registration while the feature is hidden', async () => {
      renderComponent(
        servedDefendant,
        CaseIndictmentRulingDecision.RULING,
        true,
        { caseOverrides: { state: CaseState.COMPLETED } },
      )

      expect(
        await screen.findByTestId('set-valid-defendantAppealDate'),
      ).toBeInTheDocument()

      await userEvent.click(
        screen.getByRole('button', { name: `Valmynd fyrir ${name}` }),
      )

      expect(
        screen.queryByText('Skrá áfrýjun dómfellda'),
      ).not.toBeInTheDocument()
    })

    it('names the defender who filed the appeal in the appeal bullet', async () => {
      renderComponent({
        ...servedDefendant,
        appealDefenderName: 'Vaka Dagsdóttir',
        verdict: {
          ...servedDefendant.verdict,
          appealDate: '2026-08-16T00:00:00.000Z',
        },
      } as Defendant)

      expect(
        await screen.findByText(
          /Dómfelldi áfrýjaði 16\.08\.2026 \(Vaka Dagsdóttir verjandi\)/,
        ),
      ).toBeInTheDocument()
    })
  })

  describe('withdrawing a verdict appeal', () => {
    const appealedDefendant = {
      ...mockDefendant,
      verdict: {
        id: 'verdict_id',
        serviceRequirement: 'REQUIRED',
        serviceDate: '2026-08-01T10:00:00.000Z',
        appealDate: '2026-08-16T00:00:00.000Z',
      },
    } as Defendant

    // An appeal that exists as an appeal case is withdrawn on it, for this
    // defendant, after confirming - not by clearing the verdict's date.
    it('withdraws on the appeal case when one exists', async () => {
      mockTransitionAppealCase.mockResolvedValue(true)

      renderComponent(
        appealedDefendant,
        CaseIndictmentRulingDecision.RULING,
        true,
        {
          features: [Feature.INDICTMENT_APPEAL],
          caseOverrides: {
            verdictAppealCase: { id: 'verdict_appeal_case_id' },
          },
        },
      )

      await userEvent.click(
        await screen.findByRole('button', { name: `Valmynd fyrir ${name}` }),
      )
      await userEvent.click(await screen.findByText('Afturkalla áfrýjun'))
      await userEvent.click(
        await screen.findByRole('button', { name: 'Afturkalla' }),
      )

      await waitFor(() =>
        expect(mockTransitionAppealCase).toHaveBeenCalledWith(
          mockCase(CaseType.INDICTMENT).id,
          'verdict_appeal_case_id',
          AppealCaseTransition.WITHDRAW_APPEAL,
          undefined,
          mockDefendant.id,
        ),
      )
    })

    // Withdrawing on an appeal case is closed while verdict appeals are hidden,
    // so the action is not offered rather than offered to fail.
    it('offers no withdrawal for an appeal case while the feature is hidden', async () => {
      renderComponent(
        appealedDefendant,
        CaseIndictmentRulingDecision.RULING,
        true,
        {
          caseOverrides: {
            verdictAppealCase: { id: 'verdict_appeal_case_id' },
          },
        },
      )

      await userEvent.click(
        await screen.findByRole('button', { name: `Valmynd fyrir ${name}` }),
      )

      expect(screen.queryByText('Afturkalla áfrýjun')).not.toBeInTheDocument()
    })

    // A public prosecution prosecutor is sent to this card once a verdict
    // appeal stands. The prosecution withdraws its appeal by changing the
    // review decision, and the defendant's appeal is not the prosecutor's to
    // withdraw, so the action is not offered.
    it('offers no withdrawal to a public prosecution prosecutor', async () => {
      const prosecutor = mockUser(UserRole.PROSECUTOR)

      renderComponent(
        appealedDefendant,
        CaseIndictmentRulingDecision.RULING,
        true,
        {
          features: [Feature.INDICTMENT_APPEAL],
          caseOverrides: {
            verdictAppealCase: { id: 'verdict_appeal_case_id' },
          },
          user: {
            ...prosecutor,
            institution: {
              ...prosecutor.institution,
              type: InstitutionType.PUBLIC_PROSECUTORS_OFFICE,
            },
          } as User,
        },
      )

      await userEvent.click(
        await screen.findByRole('button', { name: `Valmynd fyrir ${name}` }),
      )

      expect(await screen.findByText('Skráð í LÖKE')).toBeInTheDocument()
      expect(screen.queryByText('Afturkalla áfrýjun')).not.toBeInTheDocument()
    })

    // An appeal date stamped before appeal cases existed has nothing to
    // withdraw on; it is cleared on the verdict as before, without a modal.
    it('clears the verdict date directly when there is no appeal case', async () => {
      renderComponent(appealedDefendant)

      await userEvent.click(
        await screen.findByRole('button', { name: `Valmynd fyrir ${name}` }),
      )
      await userEvent.click(await screen.findByText('Afturkalla áfrýjun'))

      expect(
        screen.queryByRole('button', { name: 'Afturkalla' }),
      ).not.toBeInTheDocument()
      expect(mockTransitionAppealCase).not.toHaveBeenCalled()
    })
  })

  describe('prosecution statement deadline', () => {
    const servedDefendant = {
      ...mockDefendant,
      verdict: {
        serviceRequirement: 'NOT_REQUIRED',
        serviceDate: '2026-05-01T00:00:00.000Z',
      },
    } as Defendant

    it('shows the prosecution statement deadline on a standing appeal card', async () => {
      renderComponent(
        servedDefendant,
        CaseIndictmentRulingDecision.RULING,
        true,
        {
          caseOverrides: {
            verdictAppealCase: {
              id: 'verdict_appeal_case_id',
              appealState: AppealCaseState.RECEIVED,
              appealEventLogs: [
                {
                  id: 'event_id',
                  created: '2026-05-25T10:00:00.000Z',
                  eventType: AppealEventType.APPEALED,
                  defendantId: mockDefendant.id,
                  userRole: UserRole.PROSECUTOR,
                },
              ],
              statementDeadlines: [
                {
                  id: 'prosecution_deadline',
                  deadline: '2026-09-14T00:00:00.000Z',
                  isExpired: false,
                },
              ],
            },
          },
        },
      )

      expect(
        await screen.findByText((content) =>
          content.includes(
            'Frestur til að skila greinargerð er til 14.09.2026',
          ),
        ),
      ).toBeInTheDocument()
    })

    it('does not show the prosecution statement deadline for a defendant outside the appeal', async () => {
      renderComponent(
        servedDefendant,
        CaseIndictmentRulingDecision.RULING,
        true,
        {
          caseOverrides: {
            verdictAppealCase: {
              id: 'verdict_appeal_case_id',
              appealState: AppealCaseState.RECEIVED,
              appealEventLogs: [
                {
                  id: 'event_id',
                  created: '2026-05-25T10:00:00.000Z',
                  eventType: AppealEventType.APPEALED,
                  defendantId: 'other_defendant',
                  userRole: UserRole.PROSECUTOR,
                },
              ],
              statementDeadlines: [
                {
                  id: 'prosecution_deadline',
                  deadline: '2026-09-14T00:00:00.000Z',
                  isExpired: false,
                },
              ],
            },
          },
        },
      )

      expect(await screen.findByText(name)).toBeInTheDocument()
      expect(
        screen.queryByText((content) =>
          content.includes(
            'Frestur til að skila greinargerð er til 14.09.2026',
          ),
        ),
      ).not.toBeInTheDocument()
    })
  })

  describe('recording an acquittal', () => {
    const appellantDefendant = (
      districtAcquitted: boolean,
      appealAcquitted?: boolean,
    ) =>
      ({
        ...mockDefendant,
        verdict: {
          id: 'verdict_id',
          isAcquittedByPublicProsecutionOffice: districtAcquitted,
        },
        appealVerdicts:
          appealAcquitted === undefined
            ? []
            : [
                {
                  id: 'appeal_verdict_id',
                  isAcquittedByPublicProsecutionOffice: appealAcquitted,
                },
              ],
      } as Defendant)

    const completedAppeal = {
      verdictAppealCase: {
        id: 'verdict_appeal_case_id',
        appealState: AppealCaseState.COMPLETED,
        appealEventLogs: [
          {
            id: 'appealed',
            created: '2026-09-01T10:00:00.000Z',
            eventType: AppealEventType.APPEALED,
            defendantId: mockDefendant.id,
            userRole: UserRole.DEFENDER,
          },
        ],
      },
    }

    const openMenu = async () =>
      userEvent.click(
        await screen.findByRole('button', { name: `Valmynd fyrir ${name}` }),
      )

    it('reads and writes the district court verdict without a completed appeal', async () => {
      renderComponent(appellantDefendant(true))

      await openMenu()

      expect(await screen.findByText('Afskrá sýknudóm')).toBeInTheDocument()
      expect(screen.queryByText('Senda til fullnustu')).not.toBeInTheDocument()

      await userEvent.click(screen.getByText('Afskrá sýknudóm'))

      expect(
        mockSetAndSendAppealVerdictAcquittalToServer,
      ).not.toHaveBeenCalled()
    })

    it('reads the court of appeals verdict once it counts', async () => {
      renderComponent(
        appellantDefendant(true, false),
        CaseIndictmentRulingDecision.RULING,
        true,
        { caseOverrides: completedAppeal },
      )

      await openMenu()

      expect(await screen.findByText('Skrá sýknudóm')).toBeInTheDocument()
      expect(screen.queryByText('Afskrá sýknudóm')).not.toBeInTheDocument()
      expect(await screen.findByText('Skrá áfrýjunarleyfi')).toBeInTheDocument()
    })

    it('writes the court of appeals verdict once it counts', async () => {
      renderComponent(
        appellantDefendant(false, true),
        CaseIndictmentRulingDecision.RULING,
        true,
        { caseOverrides: completedAppeal },
      )

      await openMenu()

      expect(await screen.findByText('Afskrá sýknudóm')).toBeInTheDocument()
      expect(screen.queryByText('Skrá áfrýjunarleyfi')).not.toBeInTheDocument()

      await userEvent.click(screen.getByText('Afskrá sýknudóm'))

      expect(mockSetAndSendAppealVerdictAcquittalToServer).toHaveBeenCalledWith(
        {
          caseId: mockCase(CaseType.INDICTMENT).id,
          defendantId: mockDefendant.id,
          isAcquittedByPublicProsecutionOffice: false,
        },
        expect.any(Function),
      )
    })
  })
})
