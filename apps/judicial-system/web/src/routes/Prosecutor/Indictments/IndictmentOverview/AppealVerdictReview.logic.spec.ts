import { formatDate } from '@island.is/judicial-system/formatters'
import { getIndictmentAppealDeadline } from '@island.is/judicial-system/types'
import type { Defendant } from '@island.is/judicial-system-web/src/graphql/schema'
import {
  AppealCaseState,
  AppealVerdictReviewDecision,
  CaseIndictmentRulingDecision,
} from '@island.is/judicial-system-web/src/graphql/schema'

import {
  getAppealVerdictReviewDecisionLabel,
  getAppealVerdictReviewDecisions,
  getAppealVerdictReviewItems,
  getChangedAppealVerdictReviewDecisions,
  getDefendantsRequiringAppealVerdictReview,
  isAppealVerdictReviewer,
  isAppealVerdictReviewMissing,
  wasAppealVerdictReviewed,
} from './AppealVerdictReview.logic'

const { ACCEPT, REQUEST_LEAVE_TO_APPEAL } = AppealVerdictReviewDecision

const defendant = (
  id: string,
  appealVerdictReviewDecision?: AppealVerdictReviewDecision | null,
): Defendant => ({ id, appealVerdictReviewDecision })

describe('isAppealVerdictReviewer', () => {
  const user = { id: 'appeal_prosecutor_id' }
  const completed = { id: 'appeal', appealState: AppealCaseState.COMPLETED }

  it('is the appeal prosecutor once the verdict appeal is completed', () => {
    expect(
      isAppealVerdictReviewer(
        { appealProsecutor: user, verdictAppealCase: completed },
        user,
      ),
    ).toBe(true)
  })

  it.each(
    Object.values(AppealCaseState).filter(
      (state) => state !== AppealCaseState.COMPLETED,
    ),
  )('is nobody while the verdict appeal is %s', (appealState) => {
    expect(
      isAppealVerdictReviewer(
        {
          appealProsecutor: user,
          verdictAppealCase: { id: 'appeal', appealState },
        },
        user,
      ),
    ).toBe(false)
  })

  it('is not another user', () => {
    expect(
      isAppealVerdictReviewer(
        { appealProsecutor: user, verdictAppealCase: completed },
        { id: 'another_id' },
      ),
    ).toBe(false)
  })

  // Neither side having an id must not read as the two being the same.
  it('is nobody when the case has no appeal prosecutor or there is no user', () => {
    expect(
      isAppealVerdictReviewer(
        { appealProsecutor: null, verdictAppealCase: completed },
        undefined,
      ),
    ).toBe(false)
    expect(
      isAppealVerdictReviewer(
        { appealProsecutor: user, verdictAppealCase: completed },
        undefined,
      ),
    ).toBe(false)
  })

  it('is nobody on a case without a verdict appeal', () => {
    expect(isAppealVerdictReviewer({ appealProsecutor: user }, user)).toBe(
      false,
    )
  })
})

describe('getDefendantsRequiringAppealVerdictReview', () => {
  it('leaves out defendants whose indictment was cancelled or dismissed', () => {
    const convicted = defendant('convicted')

    expect(
      getDefendantsRequiringAppealVerdictReview([
        convicted,
        {
          ...defendant('dismissed'),
          indictmentCancelledOrDismissedState: {
            type: CaseIndictmentRulingDecision.DISMISSAL,
            time: '2020-09-16T19:50:08.033Z',
          },
        },
      ]),
    ).toEqual([convicted])
  })

  it.each([undefined, null])('has none for %s', (defendants) => {
    expect(getDefendantsRequiringAppealVerdictReview(defendants)).toEqual([])
  })
})

describe('getChangedAppealVerdictReviewDecisions', () => {
  it('keeps the defendants whose decision was set or changed', () => {
    const set = defendant('set', ACCEPT)
    const changed = defendant('changed', REQUEST_LEAVE_TO_APPEAL)
    const defendants = [
      set,
      changed,
      defendant('same', ACCEPT),
      defendant('undecided', null),
      defendant('unknown'),
    ]

    expect(
      getChangedAppealVerdictReviewDecisions(defendants, {
        set: null,
        changed: ACCEPT,
        same: ACCEPT,
        undecided: null,
      }),
    ).toEqual([set, changed])
  })

  it('reads the decisions the page loaded with off the defendants', () => {
    expect(
      getAppealVerdictReviewDecisions([
        defendant('a', ACCEPT),
        defendant('b', null),
      ]),
    ).toEqual({ a: ACCEPT, b: null })
  })
})

describe('isAppealVerdictReviewMissing', () => {
  it('is missing while any defendant lacks a decision', () => {
    expect(
      isAppealVerdictReviewMissing([defendant('a', ACCEPT), defendant('b')]),
    ).toBe(true)
    expect(isAppealVerdictReviewMissing([defendant('a', ACCEPT)])).toBe(false)
  })
})

describe('wasAppealVerdictReviewed', () => {
  it('was reviewed when every defendant had a decision on load', () => {
    const defendants = [defendant('a'), defendant('b')]

    expect(
      wasAppealVerdictReviewed(defendants, {
        a: ACCEPT,
        b: REQUEST_LEAVE_TO_APPEAL,
      }),
    ).toBe(true)
    expect(wasAppealVerdictReviewed(defendants, { a: ACCEPT, b: null })).toBe(
      false,
    )
    expect(wasAppealVerdictReviewed(defendants, {})).toBe(false)
  })

  it('was not reviewed when there is nobody to decide on', () => {
    expect(wasAppealVerdictReviewed([], {})).toBe(false)
  })
})

describe('getAppealVerdictReviewDecisionLabel', () => {
  it('spells the decision out', () => {
    expect(getAppealVerdictReviewDecisionLabel(ACCEPT)).toBe(
      'Una dómi Landsréttar',
    )
    expect(getAppealVerdictReviewDecisionLabel(REQUEST_LEAVE_TO_APPEAL)).toBe(
      'Áfrýjunarleyfi til Hæstaréttar',
    )
  })
})

describe('getAppealVerdictReviewItems', () => {
  // Built from the clock: a fixed date passes until the window closes.
  it('gives the prosecution deadline counted from the day the appeal ended', () => {
    const appealRulingDate = new Date().toISOString()
    const { deadlineDate } = getIndictmentAppealDeadline({
      baseDate: new Date(appealRulingDate),
    })

    expect(
      getAppealVerdictReviewItems({ id: 'appeal', appealRulingDate }),
    ).toEqual([
      { text: `Áfrýjunarfrestur ákæruvalds: ${formatDate(deadlineDate)}` },
    ])
  })

  it.each([undefined, null, { id: 'appeal' }])(
    'has nothing to say for %j',
    (verdictAppealCase) => {
      expect(getAppealVerdictReviewItems(verdictAppealCase)).toEqual([])
    },
  )
})
