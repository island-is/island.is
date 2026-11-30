import addDays from 'date-fns/addDays'

import { formatDate } from '@island.is/judicial-system/formatters'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import {
  AppealCaseState,
  AppealEventType,
  UserRole,
} from '@island.is/judicial-system-web/src/graphql/schema'

import {
  getCourtOfAppealsVerdictDefendants,
  getProsecutionSupremeCourtAppealDeadline,
  isCourtOfAppealsVerdictReleased,
} from './courtOfAppealsVerdict.logic'

describe('isCourtOfAppealsVerdictReleased', () => {
  it('is true once the verdict appeal is completed', () => {
    expect(
      isCourtOfAppealsVerdictReleased({
        verdictAppealCase: {
          id: 'appeal',
          appealState: AppealCaseState.COMPLETED,
        },
      }),
    ).toBe(true)
  })

  it.each([
    AppealCaseState.APPEALED,
    AppealCaseState.RECEIVED,
    AppealCaseState.READY_TO_COMPLETE,
  ])('is false while the verdict appeal is %s', (appealState) => {
    expect(
      isCourtOfAppealsVerdictReleased({
        verdictAppealCase: { id: 'appeal', appealState },
      }),
    ).toBe(false)
  })

  it('is false without a verdict appeal', () => {
    expect(isCourtOfAppealsVerdictReleased({})).toBe(false)
  })
})

describe('getCourtOfAppealsVerdictDefendants', () => {
  const defendants = [
    { id: 'defendant_a', name: 'Ari Prófsson' },
    { id: 'defendant_b', name: 'Bára Prófsdóttir' },
    { id: 'defendant_c', name: 'Cecilía Prófsdóttir' },
  ] as WorkingCase['defendants']

  it('returns the defendants with a standing appeal by either side', () => {
    const result = getCourtOfAppealsVerdictDefendants({
      defendants,
      verdictAppealCase: {
        id: 'appeal',
        appealEventLogs: [
          {
            id: 'e1',
            created: '2026-06-05T10:00:00.000Z',
            eventType: AppealEventType.APPEALED,
            defendantId: 'defendant_a',
            userRole: UserRole.DEFENDER,
          },
          {
            id: 'e2',
            created: '2026-06-05T10:00:00.000Z',
            eventType: AppealEventType.APPEALED,
            defendantId: 'defendant_c',
            userRole: UserRole.PROSECUTOR,
          },
        ],
      },
    })

    expect(result.map((defendant) => defendant.id)).toEqual([
      'defendant_a',
      'defendant_c',
    ])
  })

  it('leaves out a defendant whose appeal was withdrawn', () => {
    const result = getCourtOfAppealsVerdictDefendants({
      defendants,
      verdictAppealCase: {
        id: 'appeal',
        appealEventLogs: [
          {
            id: 'e1',
            created: '2026-06-04T10:00:00.000Z',
            eventType: AppealEventType.APPEALED,
            defendantId: 'defendant_a',
            userRole: UserRole.DEFENDER,
          },
          {
            id: 'e2',
            created: '2026-06-05T10:00:00.000Z',
            eventType: AppealEventType.APPEAL_WITHDRAWN,
            defendantId: 'defendant_a',
            userRole: UserRole.DEFENDER,
          },
        ],
      },
    })

    expect(result).toEqual([])
  })

  it('returns no one without a verdict appeal', () => {
    expect(getCourtOfAppealsVerdictDefendants({ defendants })).toEqual([])
  })
})

describe('getProsecutionSupremeCourtAppealDeadline', () => {
  it('runs 28 days from the ruling date, to the end of the day', () => {
    const deadline = getProsecutionSupremeCourtAppealDeadline(
      new Date(2026, 4, 16, 14, 0).toISOString(),
    )

    expect(formatDate(deadline)).toBe('13.06.2026')
    expect(deadline?.getHours()).toBe(23)
    expect(deadline?.getMinutes()).toBe(59)
  })

  it('follows the ruling date', () => {
    const rulingDate = new Date()

    expect(
      formatDate(
        getProsecutionSupremeCourtAppealDeadline(rulingDate.toISOString()),
      ),
    ).toBe(formatDate(addDays(rulingDate, 28)))
  })

  it.each([undefined, null, ''])(
    'is undefined without a ruling date (%p)',
    (appealRulingDate) => {
      expect(
        getProsecutionSupremeCourtAppealDeadline(appealRulingDate),
      ).toBeUndefined()
    },
  )
})
