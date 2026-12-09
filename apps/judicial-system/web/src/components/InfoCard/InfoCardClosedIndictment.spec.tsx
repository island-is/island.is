import { render, screen } from '@testing-library/react'

import { ROUTE_HANDLER_ROUTE } from '@island.is/judicial-system/consts'
import { formatDate } from '@island.is/judicial-system/formatters'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import {
  AppealCaseRulingDecision,
  AppealCaseState,
  AppealCaseType,
  CaseType,
  UserRole,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { mockCase } from '@island.is/judicial-system-web/src/utils/mocks'
import {
  FormContextWrapper,
  IntlProviderWrapper,
  UserContextWrapper,
} from '@island.is/judicial-system-web/src/utils/testHelpers'

import type { Props } from './InfoCardClosedIndictment'
import InfoCardClosedIndictment from './InfoCardClosedIndictment'

const DEFENDER_NATIONAL_ID = '1234567890'

// The Court of Appeals opens one row per appeal, naming it in the query string.
// Without a router the resolver falls back to the case level appeal, which is
// the very thing these tests are about.
let mockAppealCaseIdQuery: string | undefined

jest.mock('next/router', () => ({
  useRouter() {
    return { pathname: '', query: { appealCaseId: mockAppealCaseIdQuery } }
  },
}))

const renderClosedIndictment = (
  theCase: WorkingCase,
  userRole: UserRole = UserRole.PROSECUTOR,
  nationalId?: string,
  props: Props = {},
) =>
  render(
    <IntlProviderWrapper>
      <UserContextWrapper userRole={userRole} nationalId={nationalId}>
        <FormContextWrapper theCase={theCase}>
          <InfoCardClosedIndictment {...props} />
        </FormContextWrapper>
      </UserContextWrapper>
    </IntlProviderWrapper>,
  )

describe('InfoCardClosedIndictment', () => {
  beforeEach(() => {
    mockAppealCaseIdQuery = undefined
  })

  // A closed case does not stop having been merged or split. These sections
  // were on the active card only, so Landsrettur - which always renders the
  // closed card - could not see them at all.
  describe('linked cases', () => {
    const splitCaseFixture = (splitCaseDefenderNationalId?: string) =>
      ({
        ...mockCase(CaseType.INDICTMENT),
        splitCases: [
          {
            id: 'split-case-id',
            type: CaseType.INDICTMENT,
            courtCaseNumber: 'S-88/2026',
            defendants: [
              {
                id: 'split-defendant',
                name: 'Split Defendant',
                defenderNationalId: splitCaseDefenderNationalId,
                isDefenderChoiceConfirmed: Boolean(splitCaseDefenderNationalId),
              },
            ],
          },
        ],
      } as unknown as WorkingCase)

    it('shows the cases this one was merged with', async () => {
      renderClosedIndictment({
        ...mockCase(CaseType.INDICTMENT),
        mergedCases: [
          {
            id: 'merged-case-id',
            type: CaseType.INDICTMENT,
            courtCaseNumber: 'S-77/2026',
            policeCaseNumbers: ['007-2026-777'],
            judge: { name: 'Merged Judge' },
            court: { name: 'Merged Court' },
            prosecutorsOffice: { name: 'Merged Office' },
          },
        ],
      } as unknown as WorkingCase)

      await screen.findByText('S-77/2026')
      await screen.findByText('007-2026-777')
      await screen.findByText('Merged Judge')
    })

    it('shows the cases this one was split into', async () => {
      renderClosedIndictment({
        ...mockCase(CaseType.INDICTMENT),
        splitCases: [
          {
            id: 'split-case-id',
            type: CaseType.INDICTMENT,
            courtCaseNumber: 'S-88/2026',
            defendants: [{ id: 'split-defendant', name: 'Split Defendant' }],
          },
        ],
      } as unknown as WorkingCase)

      await screen.findByText('Split Defendant')
      await screen.findByText('S-88/2026')
    })

    it('shows the case this one was split from', async () => {
      renderClosedIndictment({
        ...mockCase(CaseType.INDICTMENT),
        splitCase: { id: 'parent-case-id', courtCaseNumber: 'S-99/2026' },
      } as unknown as WorkingCase)

      await screen.findByText('S-99/2026')
    })

    // Shown either way; clickable only where the user could open it.
    it('does not link a split case a defender is not a party to', async () => {
      renderClosedIndictment(
        splitCaseFixture('9999999999'),
        UserRole.DEFENDER,
        DEFENDER_NATIONAL_ID,
      )

      await screen.findByText('S-88/2026')
      expect(screen.queryByRole('link', { name: 'S-88/2026' })).toBeNull()
    })

    it('links a split case the defender is a party to', async () => {
      renderClosedIndictment(
        splitCaseFixture(DEFENDER_NATIONAL_ID),
        UserRole.DEFENDER,
        DEFENDER_NATIONAL_ID,
      )

      const link = await screen.findByRole('link', { name: 'S-88/2026' })

      expect(link).toHaveAttribute(
        'href',
        `${ROUTE_HANDLER_ROUTE}/split-case-id`,
      )
    })

    // A split case takes the civil claimants that applied to the defendant who
    // left with it, so the party who can open it is not always a defendant.
    it('links a split case the spokesperson is a party to', async () => {
      renderClosedIndictment(
        {
          ...mockCase(CaseType.INDICTMENT),
          splitCases: [
            {
              id: 'split-case-id',
              type: CaseType.INDICTMENT,
              courtCaseNumber: 'S-88/2026',
              defendants: [{ id: 'split-defendant', name: 'Split Defendant' }],
              civilClaimants: [
                {
                  id: 'split-claimant',
                  hasSpokesperson: true,
                  isSpokespersonConfirmed: true,
                  spokespersonNationalId: DEFENDER_NATIONAL_ID,
                },
              ],
            },
          ],
        } as unknown as WorkingCase,
        UserRole.DEFENDER,
        DEFENDER_NATIONAL_ID,
      )

      const link = await screen.findByRole('link', { name: 'S-88/2026' })

      expect(link).toHaveAttribute(
        'href',
        `${ROUTE_HANDLER_ROUTE}/split-case-id`,
      )
    })

    // Everyone outside the defence short-circuits the check, so they link
    // whatever the linked case carries.
    it('links a split case for a user who can open any case', async () => {
      renderClosedIndictment(splitCaseFixture(), UserRole.PROSECUTOR)

      const link = await screen.findByRole('link', { name: 'S-88/2026' })

      expect(link).toHaveAttribute(
        'href',
        `${ROUTE_HANDLER_ROUTE}/split-case-id`,
      )
    })
  })

  // A ruling order appeal is a proceeding of its own: its own case number,
  // assistant and judges. The card used to read all three off the case level
  // appeal, so a case carrying both showed one appeal's number beside the
  // other's conclusion.
  describe('the Court of Appeals section', () => {
    const caseLevelAppeal = {
      id: 'case-level-appeal',
      appealCaseNumber: 'L-100/2026',
      appealAssistant: { name: 'Case Level Assistant' },
      appealJudges: [
        { displayOrder: 0, user: { name: 'Case Level Judge One' } },
        { displayOrder: 1, user: { name: 'Case Level Judge Two' } },
        { displayOrder: 2, user: { name: 'Case Level Judge Three' } },
      ],
    }

    const rulingOrderAppeal = {
      id: 'ruling-order-appeal',
      appealCaseNumber: 'L-200/2026',
      appealAssistant: { name: 'Ruling Order Assistant' },
      appealJudges: [
        { displayOrder: 0, user: { name: 'Ruling Order Judge One' } },
        { displayOrder: 1, user: { name: 'Ruling Order Judge Two' } },
        { displayOrder: 2, user: { name: 'Ruling Order Judge Three' } },
      ],
    }

    const caseWithBothAppeals = () =>
      ({
        ...mockCase(CaseType.INDICTMENT),
        appealCase: caseLevelAppeal,
        rulingOrderAppealCases: [rulingOrderAppeal],
      } as unknown as WorkingCase)

    it('shows the appeal named in the query string, not the case level one', async () => {
      mockAppealCaseIdQuery = 'ruling-order-appeal'

      renderClosedIndictment(caseWithBothAppeals())

      await screen.findByText('L-200/2026')
      expect(screen.queryByText('L-100/2026')).toBeNull()
      await screen.findByText('Ruling Order Assistant')
      expect(screen.queryByText('Case Level Assistant')).toBeNull()
      await screen.findByText('Ruling Order Judge One')
      expect(screen.queryByText('Case Level Judge One')).toBeNull()
    })

    // The verdict appeal is a third proceeding the same card can be asked
    // about, and the URL is what says so - the same mechanism as a ruling
    // order appeal uses, not a second one beside it.
    it('shows the verdict appeal when the query string names it', async () => {
      mockAppealCaseIdQuery = 'verdict-appeal'

      renderClosedIndictment({
        ...caseWithBothAppeals(),
        verdictAppealCase: {
          id: 'verdict-appeal',
          appealCaseNumber: 'L-300/2026',
          appealAssistant: { id: 'assistant', name: 'Verdict Assistant' },
          appealJudges: [
            {
              displayOrder: 0,
              user: { id: 'judge-1', name: 'Verdict Judge One' },
            },
            {
              displayOrder: 1,
              user: { id: 'judge-2', name: 'Verdict Judge Two' },
            },
            {
              displayOrder: 2,
              user: { id: 'judge-3', name: 'Verdict Judge Three' },
            },
          ],
        },
      } as unknown as WorkingCase)

      await screen.findByText('L-300/2026')
      expect(screen.queryByText('L-100/2026')).toBeNull()
      await screen.findByText('Verdict Assistant')
      expect(screen.queryByText('Case Level Assistant')).toBeNull()
    })

    // The verdict appeal today: no case number of its own, so no section -
    // rather than borrowing the case-level appeal's.
    it('shows no section for a named appeal with no case number', async () => {
      mockAppealCaseIdQuery = 'verdict-appeal'

      renderClosedIndictment({
        ...caseWithBothAppeals(),
        verdictAppealCase: { id: 'verdict-appeal' },
      } as unknown as WorkingCase)

      // The card rendered - the police case number is on it - but the Court
      // of Appeals section is not.
      await screen.findByText('007-2021-202000')
      expect(screen.queryByText('L-100/2026')).toBeNull()
      expect(screen.queryByText('Case Level Assistant')).toBeNull()
    })

    it('still shows the case level appeal when the query string names none', async () => {
      renderClosedIndictment(caseWithBothAppeals())

      await screen.findByText('L-100/2026')
      expect(screen.queryByText('L-200/2026')).toBeNull()
    })

    // The other half of the bug: the section itself was gated on the case level
    // appeal, so a ruling order appeal on a case that never had one showed no
    // Court of Appeals details at all.
    it('shows the section for a ruling order appeal on a case with no case level appeal', async () => {
      mockAppealCaseIdQuery = 'ruling-order-appeal'

      renderClosedIndictment({
        ...mockCase(CaseType.INDICTMENT),
        appealCase: null,
        rulingOrderAppealCases: [rulingOrderAppeal],
      } as unknown as WorkingCase)

      await screen.findByText('L-200/2026')
    })

    describe('the outcome of a verdict appeal', () => {
      const verdictAppeal = {
        id: 'verdict-appeal',
        appealType: AppealCaseType.VERDICT,
        appealState: AppealCaseState.READY_TO_COMPLETE,
        appealCaseNumber: 'L-300/2026',
        appealRulingDecision: AppealCaseRulingDecision.ACCEPTING,
      }

      const caseWithAppeal = (appeal: Record<string, unknown>) =>
        ({
          ...mockCase(CaseType.INDICTMENT),
          verdictAppealCase: appeal,
        } as unknown as WorkingCase)

      it.each([AppealCaseState.READY_TO_COMPLETE, AppealCaseState.COMPLETED])(
        'shows the outcome to the Court of Appeals in state %s',
        async (appealState) => {
          mockAppealCaseIdQuery = 'verdict-appeal'

          renderClosedIndictment(
            caseWithAppeal({ ...verdictAppeal, appealState }),
            UserRole.COURT_OF_APPEALS_JUDGE,
          )

          await screen.findByText('L-300/2026')
          expect(screen.getByText('Lyktir')).toBeInTheDocument()
          expect(screen.getByText('Staðfesting')).toBeInTheDocument()
        },
      )

      it('shows the outcome to a prosecutor once the appeal is completed', async () => {
        mockAppealCaseIdQuery = 'verdict-appeal'

        renderClosedIndictment(
          caseWithAppeal({
            ...verdictAppeal,
            appealState: AppealCaseState.COMPLETED,
          }),
        )

        await screen.findByText('L-300/2026')
        expect(screen.getByText('Lyktir')).toBeInTheDocument()
        expect(screen.getByText('Staðfesting')).toBeInTheDocument()
      })

      it('does not show the outcome to a prosecutor before the appeal is completed', async () => {
        mockAppealCaseIdQuery = 'verdict-appeal'

        renderClosedIndictment(caseWithAppeal(verdictAppeal))

        await screen.findByText('L-300/2026')
        expect(screen.queryByText('Lyktir')).toBeNull()
        expect(screen.queryByText('Staðfesting')).toBeNull()
      })

      // The card is also on the overview, where the court can have picked an
      // outcome without having confirmed the appeal.
      it('shows no outcome before the court confirms the appeal', async () => {
        mockAppealCaseIdQuery = 'verdict-appeal'

        renderClosedIndictment(
          caseWithAppeal({
            ...verdictAppeal,
            appealState: AppealCaseState.APPEALED,
          }),
          UserRole.COURT_OF_APPEALS_JUDGE,
        )

        await screen.findByText('L-300/2026')
        expect(screen.queryByText('Lyktir')).toBeNull()
        expect(screen.queryByText('Staðfesting')).toBeNull()
      })

      it('shows no outcome before one is recorded', async () => {
        mockAppealCaseIdQuery = 'verdict-appeal'

        renderClosedIndictment(
          caseWithAppeal({ ...verdictAppeal, appealRulingDecision: null }),
          UserRole.COURT_OF_APPEALS_JUDGE,
        )

        await screen.findByText('L-300/2026')
        expect(screen.queryByText('Lyktir')).toBeNull()
      })

      // A page that is only about the verdict appeal hands the card that
      // appeal, so a URL naming no appeal does not fall back to the ruling
      // appeal on the same case.
      describe('given the appeal directly', () => {
        const caseWithRulingAndVerdictAppeal = () =>
          ({
            ...caseWithAppeal(verdictAppeal),
            appealCase: caseLevelAppeal,
          } as unknown as WorkingCase)

        it('shows the given appeal when the query string names none', async () => {
          const theCase = caseWithRulingAndVerdictAppeal()

          renderClosedIndictment(
            theCase,
            UserRole.COURT_OF_APPEALS_JUDGE,
            undefined,
            { appealCase: theCase.verdictAppealCase },
          )

          await screen.findByText('L-300/2026')
          expect(screen.queryByText('L-100/2026')).toBeNull()
          expect(screen.queryByText('Case Level Assistant')).toBeNull()
          expect(screen.getByText('Lyktir')).toBeInTheDocument()
          expect(screen.getByText('Staðfesting')).toBeInTheDocument()
        })

        it('shows no section when given no appeal', async () => {
          renderClosedIndictment(
            caseWithRulingAndVerdictAppeal(),
            UserRole.COURT_OF_APPEALS_JUDGE,
            undefined,
            { appealCase: null },
          )

          await screen.findByText('007-2021-202000')
          expect(screen.queryByText('L-100/2026')).toBeNull()
          expect(screen.queryByText('L-300/2026')).toBeNull()
        })

        it('falls back to the case level appeal without it', async () => {
          renderClosedIndictment(
            caseWithRulingAndVerdictAppeal(),
            UserRole.COURT_OF_APPEALS_JUDGE,
          )

          await screen.findByText('L-100/2026')
          expect(screen.queryByText('L-300/2026')).toBeNull()
          expect(screen.queryByText('Lyktir')).toBeNull()
        })
      })

      // The parties open the case from their own case list, with no appeal
      // in the URL, and learn there how the verdict appeal ended.
      describe('when the query string names no appeal', () => {
        const appealRulingDate = '2026-11-20T10:00:00.000Z'

        it('shows the outcome and the date it ended once completed', async () => {
          renderClosedIndictment(
            caseWithAppeal({
              ...verdictAppeal,
              appealState: AppealCaseState.COMPLETED,
              appealRulingDate,
            }),
          )

          await screen.findByText('L-300/2026')
          expect(screen.getByText('Lyktir')).toBeInTheDocument()
          expect(screen.getByText('Staðfesting')).toBeInTheDocument()
          expect(screen.getByText('Dagsetning lykta')).toBeInTheDocument()
          expect(
            screen.getByText(formatDate(appealRulingDate, 'PP') ?? ''),
          ).toBeInTheDocument()
        })

        it('shows nothing of the appeal before it is completed', async () => {
          renderClosedIndictment(
            caseWithAppeal({ ...verdictAppeal, appealRulingDate }),
          )

          await screen.findByText('007-2021-202000')
          expect(screen.queryByText('L-300/2026')).toBeNull()
          expect(screen.queryByText('Lyktir')).toBeNull()
          expect(screen.queryByText('Dagsetning lykta')).toBeNull()
        })

        it('leaves out the end date when it is not set', async () => {
          renderClosedIndictment(
            caseWithAppeal({
              ...verdictAppeal,
              appealState: AppealCaseState.COMPLETED,
            }),
          )

          await screen.findByText('L-300/2026')
          expect(screen.getByText('Lyktir')).toBeInTheDocument()
          expect(screen.queryByText('Dagsetning lykta')).toBeNull()
        })
      })

      it('names the prosecutor of the public prosecution office on a verdict appeal', async () => {
        renderClosedIndictment({
          ...caseWithAppeal({
            ...verdictAppeal,
            appealState: AppealCaseState.COMPLETED,
          }),
          appealProsecutor: {
            id: 'appeal-prosecutor',
            name: 'Kolbrún Skáldadóttir',
          },
        } as unknown as WorkingCase)

        await screen.findByText('L-300/2026')
        expect(screen.getByText('Saksóknari')).toBeInTheDocument()
        expect(screen.getByText('Kolbrún Skáldadóttir')).toBeInTheDocument()
      })

      it('names no prosecutor on a verdict appeal without one', async () => {
        renderClosedIndictment(
          caseWithAppeal({
            ...verdictAppeal,
            appealState: AppealCaseState.COMPLETED,
          }),
        )

        await screen.findByText('L-300/2026')
        expect(screen.queryByText('Saksóknari')).toBeNull()
      })

      it('names no prosecutor on an appeal of a ruling', async () => {
        mockAppealCaseIdQuery = 'ruling-order-appeal'

        renderClosedIndictment(
          {
            ...caseWithAppeal(verdictAppeal),
            appealProsecutor: {
              id: 'appeal-prosecutor',
              name: 'Kolbrún Skáldadóttir',
            },
            rulingOrderAppealCases: [
              { ...rulingOrderAppeal, appealType: AppealCaseType.RULING },
            ],
          } as unknown as WorkingCase,
          UserRole.COURT_OF_APPEALS_JUDGE,
        )

        await screen.findByText('L-200/2026')
        expect(screen.queryByText('Kolbrún Skáldadóttir')).toBeNull()
      })

      it('shows no outcome for an appeal of a ruling', async () => {
        mockAppealCaseIdQuery = 'ruling-order-appeal'

        renderClosedIndictment(
          {
            ...caseWithAppeal(verdictAppeal),
            rulingOrderAppealCases: [
              {
                ...rulingOrderAppeal,
                appealType: AppealCaseType.RULING,
                appealState: AppealCaseState.COMPLETED,
                appealRulingDecision: AppealCaseRulingDecision.ACCEPTING,
              },
            ],
          } as unknown as WorkingCase,
          UserRole.COURT_OF_APPEALS_JUDGE,
        )

        await screen.findByText('L-200/2026')
        expect(screen.queryByText('Lyktir')).toBeNull()
        expect(screen.queryByText('Staðfesting')).toBeNull()
      })
    })
  })

  test('links the merged case number when the merge target is in the system', async () => {
    const theCase = {
      ...mockCase(CaseType.INDICTMENT),
      mergeCase: { id: 'merged-into-id', courtCaseNumber: 'S-64/2026' },
    }

    renderClosedIndictment(theCase)

    const link = await screen.findByRole('link', { name: 'S-64/2026' })

    expect(link).toHaveAttribute(
      'href',
      `${ROUTE_HANDLER_ROUTE}/merged-into-id`,
    )
  })

  test('links the merged case number for defenders assigned to the merge target', async () => {
    const theCase = {
      ...mockCase(CaseType.INDICTMENT),
      mergeCase: {
        id: 'merged-into-id',
        courtCaseNumber: 'S-64/2026',
        type: CaseType.INDICTMENT,
        defendants: [
          {
            id: 'defendant-1',
            defenderNationalId: DEFENDER_NATIONAL_ID,
            isDefenderChoiceConfirmed: true,
          },
        ],
      },
    }

    renderClosedIndictment(theCase, UserRole.DEFENDER, DEFENDER_NATIONAL_ID)

    const link = await screen.findByRole('link', { name: 'S-64/2026' })

    expect(link).toHaveAttribute(
      'href',
      `${ROUTE_HANDLER_ROUTE}/merged-into-id`,
    )
  })

  test('does not link the merged case number for defenders not assigned to the merge target', async () => {
    const theCase = {
      ...mockCase(CaseType.INDICTMENT),
      mergeCase: {
        id: 'merged-into-id',
        courtCaseNumber: 'S-64/2026',
        type: CaseType.INDICTMENT,
        defendants: [
          {
            id: 'defendant-1',
            defenderNationalId: '9999999999',
            isDefenderChoiceConfirmed: true,
          },
        ],
      },
    }

    renderClosedIndictment(theCase, UserRole.DEFENDER, DEFENDER_NATIONAL_ID)

    await screen.findByText('S-64/2026')
    expect(screen.queryByRole('link', { name: 'S-64/2026' })).toBeNull()
  })

  test('does not link an external merged case number', async () => {
    const theCase = {
      ...mockCase(CaseType.INDICTMENT),
      mergeCaseNumber: 'S-99/2026',
    }

    renderClosedIndictment(theCase)

    await screen.findByText(/S-99\/2026/)
    expect(screen.queryByRole('link', { name: /S-99\/2026/ })).toBeNull()
  })

  test('does not link an internal merged case number when the merge target has no id', async () => {
    const theCase = {
      ...mockCase(CaseType.INDICTMENT),
      mergeCase: { courtCaseNumber: 'S-64/2026' } as WorkingCase,
    }

    renderClosedIndictment(theCase)

    await screen.findByText('S-64/2026')
    expect(screen.queryByRole('link', { name: 'S-64/2026' })).toBeNull()
  })
})
