import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import type {
  Defendant,
  User,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  AppealCaseState,
  AppealEventType,
  CaseIndictmentRulingDecision,
  CaseState,
  CaseType,
  InstitutionType,
  ServiceRequirement,
  UserRole,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  mockCase,
  mockUser,
} from '@island.is/judicial-system-web/src/utils/mocks'

import {
  canRegisterVerdictAppeal,
  canWithdrawVerdictAppeal,
  isAcquittedByPublicProsecutionOffice,
  isAfterVerdictAppealDeadline,
  isAppealVerdictInEffectForDefendant,
  withAppealDefender,
} from './VerdictTimelineCard.logic'

describe('VerdictTimelineCard.logic', () => {
  const publicProsecutorStaff = mockUser(UserRole.PUBLIC_PROSECUTOR_STAFF)

  const completedCase = (
    overrides: Partial<WorkingCase> = {},
  ): WorkingCase => ({
    ...mockCase(CaseType.INDICTMENT),
    state: CaseState.COMPLETED,
    indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
    ...overrides,
  })

  const servedDefendant = (overrides: Partial<Defendant> = {}): Defendant => ({
    id: 'defendant_id',
    verdict: {
      id: 'verdict_id',
      serviceRequirement: ServiceRequirement.REQUIRED,
      serviceDate: '2026-08-01T10:00:00.000Z',
    },
    ...overrides,
  })

  describe('canRegisterVerdictAppeal', () => {
    it('allows the public prosecution office to register for a served, unappealed verdict', () => {
      expect(
        canRegisterVerdictAppeal(
          completedCase(),
          servedDefendant(),
          publicProsecutorStaff,
        ),
      ).toBe(true)
    })

    // The office registers appeals that arrive after the deadline too, so an
    // expired deadline does not take the action away.
    it('does not care whether the deadline has run out', () => {
      expect(
        canRegisterVerdictAppeal(
          completedCase(),
          servedDefendant({ isVerdictAppealDeadlineExpired: true }),
          publicProsecutorStaff,
        ),
      ).toBe(true)
    })

    it('denies anyone but the public prosecution office', () => {
      expect(
        canRegisterVerdictAppeal(
          completedCase(),
          servedDefendant(),
          mockUser(UserRole.PROSECUTOR),
        ),
      ).toBe(false)
      expect(
        canRegisterVerdictAppeal(completedCase(), servedDefendant(), undefined),
      ).toBe(false)
    })

    it('denies once the verdict has been appealed', () => {
      expect(
        canRegisterVerdictAppeal(
          completedCase(),
          servedDefendant({
            verdict: {
              id: 'verdict_id',
              serviceRequirement: ServiceRequirement.REQUIRED,
              serviceDate: '2026-08-01T10:00:00.000Z',
              appealDate: '2026-08-16T00:00:00.000Z',
            },
          }),
          publicProsecutorStaff,
        ),
      ).toBe(false)
    })

    it('denies before the verdict has been served', () => {
      expect(
        canRegisterVerdictAppeal(
          completedCase(),
          servedDefendant({
            verdict: {
              id: 'verdict_id',
              serviceRequirement: ServiceRequirement.REQUIRED,
            },
          }),
          publicProsecutorStaff,
        ),
      ).toBe(false)
    })

    it('denies on a case that did not end in a verdict', () => {
      expect(
        canRegisterVerdictAppeal(
          completedCase({
            indictmentRulingDecision: CaseIndictmentRulingDecision.FINE,
          }),
          servedDefendant(),
          publicProsecutorStaff,
        ),
      ).toBe(false)
    })

    it('denies while the case is still open', () => {
      expect(
        canRegisterVerdictAppeal(
          completedCase({ state: CaseState.RECEIVED }),
          servedDefendant(),
          publicProsecutorStaff,
        ),
      ).toBe(false)
    })

    it('denies once the defendant has been sent to prison admin or closed without enforcement', () => {
      expect(
        canRegisterVerdictAppeal(
          completedCase(),
          servedDefendant({ isSentToPrisonAdmin: true }),
          publicProsecutorStaff,
        ),
      ).toBe(false)
      expect(
        canRegisterVerdictAppeal(
          completedCase(),
          servedDefendant({ isClosedWithoutEnforcement: true }),
          publicProsecutorStaff,
        ),
      ).toBe(false)
    })
  })

  describe('canWithdrawVerdictAppeal', () => {
    const appealedDefendant = servedDefendant({
      verdict: {
        id: 'verdict_id',
        serviceRequirement: ServiceRequirement.REQUIRED,
        serviceDate: '2026-08-01T10:00:00.000Z',
        appealDate: '2026-08-16T00:00:00.000Z',
      },
    })
    const withAppealCase = completedCase({
      verdictAppealCase: { id: 'verdict_appeal_case_id' },
    })

    it('allows the public prosecution office to withdraw on the appeal case', () => {
      expect(
        canWithdrawVerdictAppeal(
          withAppealCase,
          appealedDefendant,
          publicProsecutorStaff,
          true,
        ),
      ).toBe(true)
    })

    // A public prosecution prosecutor reaches the card once a verdict appeal
    // stands. The prosecution withdraws its own appeal by changing the review
    // decision, and the defendant's appeal is not the prosecutor's to withdraw.
    it('denies a prosecutor at the public prosecution office', () => {
      const prosecutor = mockUser(UserRole.PROSECUTOR)
      const publicProsecutionProsecutor = {
        ...prosecutor,
        institution: {
          ...prosecutor.institution,
          type: InstitutionType.PUBLIC_PROSECUTORS_OFFICE,
        },
      } as User

      expect(
        canWithdrawVerdictAppeal(
          withAppealCase,
          appealedDefendant,
          publicProsecutionProsecutor,
          true,
        ),
      ).toBe(false)
      expect(
        canWithdrawVerdictAppeal(
          completedCase(),
          appealedDefendant,
          publicProsecutionProsecutor,
          false,
        ),
      ).toBe(false)
    })

    it.each([
      UserRole.PROSECUTOR,
      UserRole.PROSECUTOR_REPRESENTATIVE,
      UserRole.DEFENDER,
    ])('denies a %s', (role) => {
      expect(
        canWithdrawVerdictAppeal(
          withAppealCase,
          appealedDefendant,
          mockUser(role),
          true,
        ),
      ).toBe(false)
      expect(
        canWithdrawVerdictAppeal(
          completedCase(),
          appealedDefendant,
          mockUser(role),
          false,
        ),
      ).toBe(false)
    })

    it('denies without a user', () => {
      expect(
        canWithdrawVerdictAppeal(
          withAppealCase,
          appealedDefendant,
          undefined,
          true,
        ),
      ).toBe(false)
    })

    it('denies when the defendant has not appealed', () => {
      expect(
        canWithdrawVerdictAppeal(
          withAppealCase,
          servedDefendant(),
          publicProsecutorStaff,
          true,
        ),
      ).toBe(false)
    })

    it('denies an appeal case while verdict appeals are hidden', () => {
      expect(
        canWithdrawVerdictAppeal(
          withAppealCase,
          appealedDefendant,
          publicProsecutorStaff,
          false,
        ),
      ).toBe(false)
    })

    // An appeal date stamped before appeal cases existed is cleared on the
    // verdict, which does not depend on the feature.
    it('allows clearing an appeal date that has no appeal case', () => {
      expect(
        canWithdrawVerdictAppeal(
          completedCase(),
          appealedDefendant,
          publicProsecutorStaff,
          false,
        ),
      ).toBe(true)
    })
  })

  describe('isAfterVerdictAppealDeadline', () => {
    const deadline = '2026-08-29T23:59:59.999Z'

    it('is false on the last day of the deadline', () => {
      expect(
        isAfterVerdictAppealDeadline(
          servedDefendant({ verdictAppealDeadline: deadline }),
          new Date('2026-08-29T00:00:00.000Z'),
        ),
      ).toBe(false)
    })

    it('is true the day after', () => {
      expect(
        isAfterVerdictAppealDeadline(
          servedDefendant({ verdictAppealDeadline: deadline }),
          new Date('2026-08-30T00:00:00.000Z'),
        ),
      ).toBe(true)
    })

    it('is false when no deadline is known', () => {
      expect(
        isAfterVerdictAppealDeadline(
          servedDefendant(),
          new Date('2030-01-01T00:00:00.000Z'),
        ),
      ).toBe(false)
    })
  })

  describe('withAppealDefender', () => {
    it('names the appeal defender after the text', () => {
      expect(
        withAppealDefender('Dómfelldi áfrýjaði 16.08.2026', 'Vaka Dagsdóttir'),
      ).toBe('Dómfelldi áfrýjaði 16.08.2026 (Vaka Dagsdóttir verjandi)')
    })

    it('leaves the text alone without one', () => {
      expect(withAppealDefender('Dómfelldi áfrýjaði 16.08.2026', null)).toBe(
        'Dómfelldi áfrýjaði 16.08.2026',
      )
    })
  })

  describe('the verdict that counts for a defendant', () => {
    const appealedBy = (defendantId: string, userRole: UserRole) => ({
      id: `event_${defendantId}_${userRole}`,
      created: '2026-09-01T10:00:00.000Z',
      eventType: AppealEventType.APPEALED,
      defendantId,
      userRole,
    })

    const withAppeal = (
      appealState: AppealCaseState,
      appealEventLogs = [appealedBy('defendant_id', UserRole.DEFENDER)],
    ) =>
      completedCase({
        verdictAppealCase: { id: 'appeal_id', appealState, appealEventLogs },
      })

    const defendant = (
      districtAcquitted: boolean,
      appealAcquitted?: boolean,
    ): Defendant =>
      servedDefendant({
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
      })

    it('is the district court verdict without a verdict appeal', () => {
      expect(
        isAppealVerdictInEffectForDefendant(completedCase(), defendant(true)),
      ).toBe(false)
      expect(
        isAcquittedByPublicProsecutionOffice(completedCase(), defendant(true)),
      ).toBe(true)
    })

    it.each([
      AppealCaseState.APPEALED,
      AppealCaseState.RECEIVED,
      AppealCaseState.WITHDRAWN,
    ])('is the district court verdict while the appeal is %s', (state) => {
      expect(
        isAcquittedByPublicProsecutionOffice(
          withAppeal(state),
          defendant(true, false),
        ),
      ).toBe(true)
    })

    it('is the court of appeals verdict for an appellant of a completed appeal', () => {
      const workingCase = withAppeal(AppealCaseState.COMPLETED)

      expect(
        isAppealVerdictInEffectForDefendant(workingCase, defendant(false)),
      ).toBe(true)
      expect(
        isAcquittedByPublicProsecutionOffice(
          workingCase,
          defendant(false, true),
        ),
      ).toBe(true)
      expect(
        isAcquittedByPublicProsecutionOffice(
          workingCase,
          defendant(true, false),
        ),
      ).toBe(false)
    })

    it('counts a defendant appealed against by the prosecution', () => {
      expect(
        isAcquittedByPublicProsecutionOffice(
          withAppeal(AppealCaseState.COMPLETED, [
            appealedBy('defendant_id', UserRole.PROSECUTOR),
          ]),
          defendant(false, true),
        ),
      ).toBe(true)
    })

    it('reads no acquittal before the court of appeals verdict is recorded', () => {
      expect(
        isAcquittedByPublicProsecutionOffice(
          withAppeal(AppealCaseState.COMPLETED),
          defendant(true),
        ),
      ).toBe(false)
    })

    it('keeps the district court verdict for a co-defendant not party to the appeal', () => {
      const workingCase = withAppeal(AppealCaseState.COMPLETED, [
        appealedBy('other_defendant_id', UserRole.DEFENDER),
      ])

      expect(
        isAppealVerdictInEffectForDefendant(workingCase, defendant(true)),
      ).toBe(false)
      expect(
        isAcquittedByPublicProsecutionOffice(workingCase, defendant(true)),
      ).toBe(true)
    })

    it('keeps the district court verdict for a defendant who withdrew', () => {
      const workingCase = withAppeal(AppealCaseState.COMPLETED, [
        appealedBy('defendant_id', UserRole.DEFENDER),
        {
          id: 'withdrawn',
          created: '2026-09-02T10:00:00.000Z',
          eventType: AppealEventType.APPEAL_WITHDRAWN,
          defendantId: 'defendant_id',
          userRole: UserRole.DEFENDER,
        },
      ])

      expect(
        isAcquittedByPublicProsecutionOffice(workingCase, defendant(true)),
      ).toBe(true)
    })
  })
})
