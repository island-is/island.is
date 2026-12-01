import { AppealCaseState } from './appealCase'
import { AppealEventType } from './eventLog'
import { UserRole } from './user'
import {
  getStandingVerdictAppealEvents,
  getVerdictAppellantSide,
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
