import each from 'jest-each'

import {
  AppealCaseState,
  AppealDecisionPartyRole,
  CaseAppealDecision,
  CaseIndictmentRulingDecision,
  CaseType,
} from '@island.is/judicial-system/types'

import { AppealCase, Case } from '../../repository'
import {
  getIndictmentCaseLevelAppealInfo,
  getRequestCaseLevelAppealInfo,
} from '../appealCase.helpers'

describe('getRequestCaseLevelAppealInfo', () => {
  it('returns empty appeal info when no ruling date is provided', () => {
    const theCase = { type: CaseType.CUSTODY } as Case

    expect(getRequestCaseLevelAppealInfo(theCase)).toEqual({})
  })

  it('returns canBeAppealed when prosecutor and defender postponed their decisions', () => {
    const theCase = {
      type: CaseType.CUSTODY,
      rulingDate: new Date('2022-06-15T19:50:08.033Z'),
      appealDecisions: [
        {
          rulingFileId: null,
          partyRole: AppealDecisionPartyRole.DEFENDANT,
          decision: CaseAppealDecision.POSTPONE,
        },
        {
          rulingFileId: null,
          partyRole: AppealDecisionPartyRole.PROSECUTOR,
          decision: CaseAppealDecision.POSTPONE,
        },
      ],
    } as unknown as Case

    const info = getRequestCaseLevelAppealInfo(theCase)

    expect(info).toEqual({
      hasBeenAppealed: false,
      canBeAppealed: true,
      canDefenderAppeal: true,
      canProsecutorAppeal: true,
      appealDeadline: new Date('2022-06-18T19:50:08.033Z'),
      isAppealDeadlineExpired: true,
    })
  })

  it('returns hasBeenAppealed when an appeal exists and the case was not accepted in court', () => {
    const theCase = {
      type: CaseType.CUSTODY,
      rulingDate: new Date('2022-06-15T19:50:08.033Z'),
      appealDecisions: [
        {
          rulingFileId: null,
          partyRole: AppealDecisionPartyRole.DEFENDANT,
          decision: CaseAppealDecision.APPEAL,
        },
        {
          rulingFileId: null,
          partyRole: AppealDecisionPartyRole.PROSECUTOR,
          decision: CaseAppealDecision.NOT_APPLICABLE,
        },
      ],
      appealCase: { appealState: AppealCaseState.APPEALED } as AppealCase,
    } as unknown as Case

    const info = getRequestCaseLevelAppealInfo(theCase)

    expect(info).toEqual({
      hasBeenAppealed: true,
      canBeAppealed: false,
      canDefenderAppeal: false,
      canProsecutorAppeal: false,
      appealDeadline: new Date('2022-06-18T19:50:08.033Z'),
      isAppealDeadlineExpired: true,
    })
  })

  it('treats both parties accepting in court as not appealed even when an appealCase exists', () => {
    const theCase = {
      type: CaseType.CUSTODY,
      rulingDate: new Date('2022-06-15T19:50:08.033Z'),
      appealDecisions: [
        {
          rulingFileId: null,
          partyRole: AppealDecisionPartyRole.DEFENDANT,
          decision: CaseAppealDecision.ACCEPT,
        },
        {
          rulingFileId: null,
          partyRole: AppealDecisionPartyRole.PROSECUTOR,
          decision: CaseAppealDecision.ACCEPT,
        },
      ],
      appealCase: { appealState: AppealCaseState.APPEALED } as AppealCase,
    } as unknown as Case

    const info = getRequestCaseLevelAppealInfo(theCase)

    expect(info).toMatchObject({
      hasBeenAppealed: false,
      canBeAppealed: false,
    })
  })

  each([
    [CaseAppealDecision.POSTPONE, true],
    [CaseAppealDecision.NOT_APPLICABLE, true],
    [CaseAppealDecision.ACCEPT, false],
    [CaseAppealDecision.APPEAL, false],
  ]).it(
    'returns canProsecutorAppeal=%s when prosecutorAppealDecision=%s',
    (decision: CaseAppealDecision, expected: boolean) => {
      const theCase = {
        type: CaseType.CUSTODY,
        rulingDate: new Date('2022-06-15T19:50:08.033Z'),
        appealDecisions: [
          {
            rulingFileId: null,
            partyRole: AppealDecisionPartyRole.PROSECUTOR,
            decision,
          },
        ],
      } as unknown as Case

      const info = getRequestCaseLevelAppealInfo(theCase)

      expect(info.canProsecutorAppeal).toBe(expected)
    },
  )

  each([
    [CaseAppealDecision.POSTPONE, true],
    [CaseAppealDecision.NOT_APPLICABLE, true],
    [CaseAppealDecision.ACCEPT, false],
    [CaseAppealDecision.APPEAL, false],
  ]).it(
    'returns canDefenderAppeal=%s when accusedAppealDecision=%s',
    (decision: CaseAppealDecision, expected: boolean) => {
      const theCase = {
        type: CaseType.CUSTODY,
        rulingDate: new Date('2022-06-15T19:50:08.033Z'),
        appealDecisions: [
          {
            rulingFileId: null,
            partyRole: AppealDecisionPartyRole.DEFENDANT,
            decision,
          },
        ],
      } as unknown as Case

      const info = getRequestCaseLevelAppealInfo(theCase)

      expect(info.canDefenderAppeal).toBe(expected)
    },
  )
})

describe('getIndictmentCaseLevelAppealInfo', () => {
  it('returns empty appeal info when ruling decision is not DISMISSAL', () => {
    const theCase = {
      type: CaseType.INDICTMENT,
      indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
      rulingDate: new Date('2022-06-15T19:50:08.033Z'),
    } as Case

    expect(getIndictmentCaseLevelAppealInfo(theCase)).toEqual({})
  })

  it('returns empty appeal info when no ruling date', () => {
    const theCase = {
      type: CaseType.INDICTMENT,
      indictmentRulingDecision: CaseIndictmentRulingDecision.DISMISSAL,
    } as Case

    expect(getIndictmentCaseLevelAppealInfo(theCase)).toEqual({})
  })

  it('returns canBeAppealed when an indictment dismissal has not been appealed', () => {
    const theCase = {
      type: CaseType.INDICTMENT,
      indictmentRulingDecision: CaseIndictmentRulingDecision.DISMISSAL,
      rulingDate: new Date('2022-06-15T19:50:08.033Z'),
    } as Case

    expect(getIndictmentCaseLevelAppealInfo(theCase)).toEqual({
      hasBeenAppealed: false,
      canBeAppealed: true,
      canProsecutorAppeal: true,
      canDefenderAppeal: true,
      appealDeadline: new Date('2022-06-18T19:50:08.033Z'),
      isAppealDeadlineExpired: true,
    })
  })

  it('returns hasBeenAppealed when an indictment dismissal has been appealed', () => {
    const theCase = {
      type: CaseType.INDICTMENT,
      indictmentRulingDecision: CaseIndictmentRulingDecision.DISMISSAL,
      rulingDate: new Date('2022-06-15T19:50:08.033Z'),
      appealCase: { appealState: AppealCaseState.APPEALED } as AppealCase,
    } as Case

    expect(getIndictmentCaseLevelAppealInfo(theCase)).toEqual({
      hasBeenAppealed: true,
      canBeAppealed: false,
      canProsecutorAppeal: false,
      canDefenderAppeal: false,
      appealDeadline: new Date('2022-06-18T19:50:08.033Z'),
      isAppealDeadlineExpired: true,
    })
  })

  it('returns isAppealDeadlineExpired=false when the deadline is in the future', () => {
    const rulingDate = new Date()
    rulingDate.setSeconds(rulingDate.getSeconds() + 100)
    const theCase = {
      type: CaseType.INDICTMENT,
      indictmentRulingDecision: CaseIndictmentRulingDecision.DISMISSAL,
      rulingDate,
    } as Case

    expect(
      getIndictmentCaseLevelAppealInfo(theCase).isAppealDeadlineExpired,
    ).toBe(false)
  })
})
