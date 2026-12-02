import { AppealCaseState } from './appealCase'
import { AppealEventType } from './eventLog'
import { UserRole } from './user'
import {
  getStandingVerdictAppealEvents,
  getVerdictAppellantSide,
  isAcquittedOnVerdictInEffect,
  isAppealVerdictInEffect,
  isStandingVerdictAppellant,
  type VerdictAppealEvent,
} from './verdictAppellant'

const event = (
  defendantId: string | null,
  eventType: AppealEventType,
  userRole: UserRole,
  created: string,
): VerdictAppealEvent => ({ defendantId, eventType, userRole, created })

describe('getVerdictAppellantSide', () => {
  it.each([UserRole.PROSECUTOR, UserRole.PROSECUTOR_REPRESENTATIVE])(
    'reads %s as the prosecution',
    (role) => {
      expect(getVerdictAppellantSide(role)).toBe('PROSECUTION')
    },
  )

  it.each([UserRole.DEFENDER, UserRole.PUBLIC_PROSECUTOR_STAFF, undefined])(
    'reads %s as the defence',
    (role) => {
      expect(getVerdictAppellantSide(role)).toBe('DEFENCE')
    },
  )
})

describe('getStandingVerdictAppealEvents', () => {
  it('returns nothing without events', () => {
    expect(getStandingVerdictAppealEvents(undefined)).toEqual([])
    expect(getStandingVerdictAppealEvents(null)).toEqual([])
  })

  it('keeps the latest appeal of each side of each defendant', () => {
    const defence = event(
      'd1',
      AppealEventType.APPEALED,
      UserRole.DEFENDER,
      '2026-01-01T10:00:00Z',
    )
    const prosecution = event(
      'd1',
      AppealEventType.APPEALED,
      UserRole.PROSECUTOR,
      '2026-01-02T10:00:00Z',
    )

    expect(getStandingVerdictAppealEvents([defence, prosecution])).toEqual([
      defence,
      prosecution,
    ])
  })

  it('drops a side whose latest event is a withdrawal', () => {
    const prosecution = event(
      'd1',
      AppealEventType.APPEALED,
      UserRole.PROSECUTOR,
      '2026-01-01T10:00:00Z',
    )

    expect(
      getStandingVerdictAppealEvents([
        event(
          'd1',
          AppealEventType.APPEALED,
          UserRole.DEFENDER,
          '2026-01-01T10:00:00Z',
        ),
        event(
          'd1',
          AppealEventType.APPEAL_WITHDRAWN,
          UserRole.DEFENDER,
          '2026-01-02T10:00:00Z',
        ),
        prosecution,
      ]),
    ).toEqual([prosecution])
  })

  it('counts an appeal filed again after a withdrawal', () => {
    const appealedAgain = event(
      'd1',
      AppealEventType.APPEALED,
      UserRole.DEFENDER,
      '2026-01-03T10:00:00Z',
    )

    expect(
      getStandingVerdictAppealEvents([
        appealedAgain,
        event(
          'd1',
          AppealEventType.APPEAL_WITHDRAWN,
          UserRole.DEFENDER,
          '2026-01-02T10:00:00Z',
        ),
        event(
          'd1',
          AppealEventType.APPEALED,
          UserRole.DEFENDER,
          '2026-01-01T10:00:00Z',
        ),
      ]),
    ).toEqual([appealedAgain])
  })

  it.each([
    ['the appeal comes first', false],
    ['the withdrawal comes first', true],
  ])(
    'lets the withdrawal decide a shared timestamp when %s',
    (_, withdrawalFirst) => {
      const appealed = event(
        'defendant-1',
        AppealEventType.APPEALED,
        UserRole.DEFENDER,
        '2026-01-01T10:00:00.000Z',
      )
      const withdrawn = event(
        'defendant-1',
        AppealEventType.APPEAL_WITHDRAWN,
        UserRole.DEFENDER,
        '2026-01-01T10:00:00.000Z',
      )

      expect(
        getStandingVerdictAppealEvents(
          withdrawalFirst ? [withdrawn, appealed] : [appealed, withdrawn],
        ),
      ).toEqual([])
    },
  )

  it('compares Date and string timestamps alike', () => {
    const withdrawn = {
      defendantId: 'd1',
      eventType: AppealEventType.APPEAL_WITHDRAWN,
      userRole: UserRole.DEFENDER,
      created: new Date('2026-01-02T10:00:00Z'),
    }

    expect(
      getStandingVerdictAppealEvents([
        event(
          'd1',
          AppealEventType.APPEALED,
          UserRole.DEFENDER,
          '2026-01-01T10:00:00Z',
        ),
        withdrawn,
      ]),
    ).toEqual([])
  })

  it('ignores events without a defendant and other event types', () => {
    expect(
      getStandingVerdictAppealEvents([
        event(
          null,
          AppealEventType.APPEALED,
          UserRole.PROSECUTOR,
          '2026-01-01T10:00:00Z',
        ),
        event(
          'd1',
          AppealEventType.APPEAL_COMPLETED,
          UserRole.PROSECUTOR,
          '2026-01-01T10:00:00Z',
        ),
      ]),
    ).toEqual([])
  })
})

describe('isStandingVerdictAppellant', () => {
  const eventLogs = [
    event(
      'd1',
      AppealEventType.APPEALED,
      UserRole.DEFENDER,
      '2026-01-01T10:00:00Z',
    ),
  ]

  it('is true for a defendant with a standing appeal', () => {
    expect(isStandingVerdictAppellant(eventLogs, 'd1')).toBe(true)
  })

  it('is false for a co-defendant who is not party to the appeal', () => {
    expect(isStandingVerdictAppellant(eventLogs, 'd2')).toBe(false)
  })
})

describe('isAppealVerdictInEffect', () => {
  const appealEventLogs = [
    event(
      'd1',
      AppealEventType.APPEALED,
      UserRole.PROSECUTOR,
      '2026-01-01T10:00:00Z',
    ),
  ]

  it('is true for an appellant of a completed verdict appeal', () => {
    expect(
      isAppealVerdictInEffect(
        { appealState: AppealCaseState.COMPLETED, appealEventLogs },
        'd1',
      ),
    ).toBe(true)
  })

  it('is false for a co-defendant who is not party to the appeal', () => {
    expect(
      isAppealVerdictInEffect(
        { appealState: AppealCaseState.COMPLETED, appealEventLogs },
        'd2',
      ),
    ).toBe(false)
  })

  it.each([
    AppealCaseState.APPEALED,
    AppealCaseState.RECEIVED,
    AppealCaseState.READY_TO_COMPLETE,
    AppealCaseState.WITHDRAWN,
  ])('is false while the appeal is %s', (appealState) => {
    expect(
      isAppealVerdictInEffect({ appealState, appealEventLogs }, 'd1'),
    ).toBe(false)
  })

  it('is false without a verdict appeal', () => {
    expect(isAppealVerdictInEffect(undefined, 'd1')).toBe(false)
    expect(isAppealVerdictInEffect(null, 'd1')).toBe(false)
  })
})

describe('isAcquittedOnVerdictInEffect', () => {
  const appealEventLogs = [
    event(
      'd1',
      AppealEventType.APPEALED,
      UserRole.DEFENDER,
      '2026-01-01T10:00:00Z',
    ),
  ]
  const completedAppeal = {
    appealState: AppealCaseState.COMPLETED,
    appealEventLogs,
  }

  it('reads the district court record without a verdict appeal', () => {
    expect(
      isAcquittedOnVerdictInEffect({
        verdictAppealCase: undefined,
        defendantId: 'd1',
        isDistrictVerdictAcquitted: true,
        isAppealVerdictAcquitted: false,
      }),
    ).toBe(true)
  })

  it('reads the district court record while the appeal is not completed', () => {
    expect(
      isAcquittedOnVerdictInEffect({
        verdictAppealCase: {
          appealState: AppealCaseState.RECEIVED,
          appealEventLogs,
        },
        defendantId: 'd1',
        isDistrictVerdictAcquitted: true,
        isAppealVerdictAcquitted: false,
      }),
    ).toBe(true)
  })

  it('reads the court of appeals record once that verdict is in effect', () => {
    expect(
      isAcquittedOnVerdictInEffect({
        verdictAppealCase: completedAppeal,
        defendantId: 'd1',
        isDistrictVerdictAcquitted: false,
        isAppealVerdictAcquitted: true,
      }),
    ).toBe(true)
    expect(
      isAcquittedOnVerdictInEffect({
        verdictAppealCase: completedAppeal,
        defendantId: 'd1',
        isDistrictVerdictAcquitted: true,
        isAppealVerdictAcquitted: false,
      }),
    ).toBe(false)
  })

  it('is not acquitted when the court of appeals verdict has no record', () => {
    expect(
      isAcquittedOnVerdictInEffect({
        verdictAppealCase: completedAppeal,
        defendantId: 'd1',
        isDistrictVerdictAcquitted: true,
        isAppealVerdictAcquitted: undefined,
      }),
    ).toBe(false)
  })

  it('keeps the district court record for a co-defendant not party to the appeal', () => {
    expect(
      isAcquittedOnVerdictInEffect({
        verdictAppealCase: completedAppeal,
        defendantId: 'd2',
        isDistrictVerdictAcquitted: true,
        isAppealVerdictAcquitted: false,
      }),
    ).toBe(true)
  })

  it('treats a missing record as not acquitted', () => {
    expect(
      isAcquittedOnVerdictInEffect({
        verdictAppealCase: null,
        defendantId: 'd1',
        isDistrictVerdictAcquitted: null,
      }),
    ).toBe(false)
  })
})
