import {
  AppealCaseState,
  AppealDecisionPartyRole,
  AppealEventType,
  AppealOrigin,
  type AppealStatementParty,
  CaseAppealDecision,
  CaseIndictmentRulingDecision,
  getAppealDeadlineDate,
  getAppealJudgeUserIds,
  isCourtOfAppealsUser,
  isDefenceUser,
  isDefenderOfRequestCaseDefendant,
  isIndictmentCase,
  isProsecutionUser,
  isRequestCase,
  isSameAppealBench,
  prosecutionRoles,
  type User,
  UserRole,
  verdictAppealFileCategories,
  VerdictAppealStatus,
} from '@island.is/judicial-system/types'

import {
  AppealCase,
  AppealCourtSession,
  AppealDecision,
  AppealEventLog,
  Case,
  CaseFile,
  CivilClaimant,
  Defendant,
} from '../repository'

// How the court of appeals concludes a verdict appeal is its own until it is
// released. The court confirms the outcome (READY_TO_COMPLETE) and the appeal
// is completed when the outcome is released (COMPLETED). Until then every
// other user is presented with an appeal still in progress, whatever the court
// has saved on it and whether or not it has confirmed it: the outcome is
// withheld, a confirmed appeal reads as APPEALED under advisement whatever
// status the court records, and before confirmation a recorded status of
// completed reads as under advisement. Statement deadlines are kept: an appeal
// under advisement still carries the deadlines that ran out, and dropping them
// at confirmation would tell everyone the court has concluded. Once completed,
// nothing is withheld or rewritten. The court's ruling document is not part of this: it stays with
// the court in every state (canUserAccessCaseFileCategory).
export const getVerdictAppealOutcomeOverride = (
  verdictAppealCase: AppealCase,
  user: User | undefined,
) =>
  isCourtOfAppealsUser(user) ||
  verdictAppealCase.appealState === AppealCaseState.COMPLETED
    ? {}
    : {
        appealRulingDecision: undefined,
        appealRulingType: undefined,
        appealConclusion: undefined,
        appealRulingModifiedHistory: undefined,
        appealRulingDate: undefined,
        ...(verdictAppealCase.appealState === AppealCaseState.READY_TO_COMPLETE
          ? { appealState: AppealCaseState.APPEALED }
          : {}),
        // A confirmed appeal is under advisement for everyone else, whatever
        // the court records on it afterwards. Before that, a recorded status of
        // completed says the same thing as a confirmed appeal, so it is held
        // where the lists hold it: under advisement.
        ...(verdictAppealCase.appealState ===
          AppealCaseState.READY_TO_COMPLETE ||
        verdictAppealCase.verdictAppealStatus === VerdictAppealStatus.COMPLETED
          ? { verdictAppealStatus: VerdictAppealStatus.UNDER_ADVISEMENT }
          : {}),
      }

// What is frozen once a verdict appeal is completed: what the court of appeals
// recorded about how it ended, and the court's case number, bench and
// assistant under which it was decided.
const lockedCompletedVerdictAppealFields = [
  'appealRulingDecision',
  'appealRulingType',
  'appealConclusion',
  'appealRulingDate',
  'appealRulingModifiedHistory',
  'verdictAppealStatus',
  'appealCaseNumber',
  'appealAssistantId',
  'appealJudgeIds',
] as const

type LockedCompletedVerdictAppealField =
  typeof lockedCompletedVerdictAppealFields[number]

const toComparableLockedValue = (value: unknown): unknown =>
  value instanceof Date ? value.getTime() : value ?? undefined

// The locked fields an update to a completed verdict appeal would change. A
// field the update leaves out changes nothing, nor does one sent with the
// value already stored - a form that saves every field it shows sends those
// back. Anything else is a change, an empty or null value included, since it
// is written over what is stored:
// - a note in the modification history is always a change: it is appended to
//   what is there, and an empty or null history is written over it;
// - the bench is a change when it differs from the stored one, in the same
//   judges in the same order, as update replaces it; a null bench is not sent
//   at all, and an empty one clears the bench.
export const changedLockedCompletedVerdictAppealFields = (
  appealCase: Pick<
    AppealCase,
    | Exclude<LockedCompletedVerdictAppealField, 'appealJudgeIds'>
    | 'appealJudges'
  >,
  update: Partial<Record<LockedCompletedVerdictAppealField, unknown>>,
): LockedCompletedVerdictAppealField[] =>
  lockedCompletedVerdictAppealFields.filter((field) => {
    if (field === 'appealJudgeIds') {
      const appealJudgeIds = update.appealJudgeIds

      return (
        Array.isArray(appealJudgeIds) &&
        !isSameAppealBench(appealJudgeIds, getAppealJudgeUserIds(appealCase))
      )
    }

    const value = update[field]

    if (value === undefined) {
      return false
    }

    if (field === 'appealRulingModifiedHistory' && value) {
      return true
    }

    // Dates arrive as dates or as the ISO strings they were sent as.
    const next =
      field === 'appealRulingDate' && typeof value === 'string'
        ? new Date(value)
        : value

    return (
      toComparableLockedValue(next) !==
      toComparableLockedValue(appealCase[field])
    )
  })

// The appeal case a case file belongs to: the ruling-order appeal the file
// carries in its rulingFileId, the verdict appeal for an appeal declaration or
// statement and what is filed with either, or the case-level ruling appeal for
// everything else.
//
// The verdict appeal files need their own arm because they are case level too -
// the verdict appeal and the ruling appeal are told apart by appeal type, not
// by a ruling file.
export const findAppealCaseOfCaseFile = (
  theCase: Case,
  file: Pick<CaseFile, 'rulingFileId' | 'category'>,
): AppealCase | undefined => {
  if (file.rulingFileId) {
    return theCase.rulingOrderAppealCases?.find(
      (appealCase) => appealCase.rulingFileId === file.rulingFileId,
    )
  }

  if (file.category && verdictAppealFileCategories.includes(file.category)) {
    return theCase.verdictAppealCase
  }

  return theCase.appealCase
}

// Defendants and civil claimants a defence user represents on an indictment —
// district and/or appeal confirmation. Empty for request cases (collective
// defence, no per-party rows) and when the national id matches no party.
export const resolveDefenceParties = (
  theCase: Case,
  nationalId: string,
): { defendantId?: string; civilClaimantId?: string }[] => {
  if (!isIndictmentCase(theCase.type)) {
    return []
  }

  const parties: { defendantId?: string; civilClaimantId?: string }[] = []

  for (const defendant of theCase.defendants ?? []) {
    if (
      Defendant.isConfirmedDefenderOfDefendant(nationalId, [defendant]) ||
      Defendant.isConfirmedAppealDefenderOfDefendant(nationalId, [defendant])
    ) {
      parties.push({ defendantId: defendant.id })
    }
  }

  for (const civilClaimant of theCase.civilClaimants ?? []) {
    if (
      CivilClaimant.isConfirmedSpokespersonOfCivilClaimant(nationalId, [
        civilClaimant,
      ]) ||
      CivilClaimant.isConfirmedAppealSpokespersonOfCivilClaimant(nationalId, [
        civilClaimant,
      ])
    ) {
      parties.push({ civilClaimantId: civilClaimant.id })
    }
  }

  return parties
}

// A verdict appeal has two sides. The defence side is a defendant appealing -
// through their defender in the system, or registered by the public
// prosecution office on a letter; the prosecution side is the public
// prosecution reviewer appealing the verdict regarding that defendant. Both are
// per defendant, and they are independent: either or both may stand.
export type VerdictAppellantSide = 'DEFENCE' | 'PROSECUTION'

export interface VerdictAppellant {
  defendantId: string
  side: VerdictAppellantSide
}

export const verdictAppellantSide = (
  userRole: UserRole,
): VerdictAppellantSide =>
  prosecutionRoles.includes(userRole) ? 'PROSECUTION' : 'DEFENCE'

// The appellants of a verdict appeal that currently stand, read from the appeal
// event log: for each (defendant, side) the latest APPEALED / APPEAL_WITHDRAWN
// event decides, so a party that withdrew and appealed again while the deadline
// ran still counts. Events without a defendant are not verdict appeal events.
export const standingVerdictAppellants = (
  appealCase: Pick<AppealCase, 'appealEventLogs'>,
): VerdictAppellant[] =>
  standingVerdictAppealEvents(appealCase).map((eventLog) => ({
    defendantId: eventLog.defendantId as string,
    side: verdictAppellantSide(eventLog.userRole),
  }))

// The APPEALED event behind each standing appellant, for the callers that need
// more than who appealed - the event's timestamp is when the prosecution filed.
export const standingVerdictAppealEvents = (
  appealCase: Pick<AppealCase, 'appealEventLogs'>,
): AppealEventLog[] => {
  const latestByAppellant = new Map<string, AppealEventLog>()

  for (const eventLog of appealCase.appealEventLogs ?? []) {
    if (
      !eventLog.defendantId ||
      (eventLog.eventType !== AppealEventType.APPEALED &&
        eventLog.eventType !== AppealEventType.APPEAL_WITHDRAWN)
    ) {
      continue
    }

    const key = `${eventLog.defendantId}:${verdictAppellantSide(
      eventLog.userRole,
    )}`
    const latest = latestByAppellant.get(key)

    if (!latest || eventLog.created > latest.created) {
      latestByAppellant.set(key, eventLog)
    }
  }

  return Array.from(latestByAppellant.values()).filter(
    (eventLog) => eventLog.eventType === AppealEventType.APPEALED,
  )
}

// How far a verdict appeal has come, as the public prosecution follows it. The
// stages are read off what each step leaves behind rather than stored, and the
// furthest one reached wins:
//   - SENT: an appeal summons has gone to the court of appeals;
//   - RECEIVED: the court of appeals has given the appeal a case number;
//   - STATEMENT_DEADLINES: a party has a statement deadline still running;
//   - SCHEDULED: the court of appeals has called a session that is yet to be
//     held.
// An appeal that has not been sent has no stage yet, and neither does one that
// was withdrawn, since none of these describes it.
//
// Those four are read off what has happened to the appeal, and are what a list
// shows until the court of appeals records a status of its own. Once it has,
// the recorded status decides the stage instead, and adds the three only the
// court can say:
//   - POSTPONED: the court has postponed the appeal;
//   - UNDER_ADVISEMENT: the appeal has been heard and awaits judgment.
//
// COMPLETED is shown once the appeal is completed, when its outcome is
// released to everyone. Before that nothing about how an appeal ended may
// change for anyone outside the court of appeals, so neither a recorded status
// of completed nor the court's confirmation (READY_TO_COMPLETE) moves a list:
// it keeps the appeal under advisement, which is where an appeal stands before
// it is finished.
export type VerdictAppealProgress =
  | 'SENT'
  | 'RECEIVED'
  | 'STATEMENT_DEADLINES'
  | 'SCHEDULED'
  | 'POSTPONED'
  | 'UNDER_ADVISEMENT'
  | 'COMPLETED'

const recordedVerdictAppealProgress: Record<
  VerdictAppealStatus,
  VerdictAppealProgress
> = {
  [VerdictAppealStatus.STATEMENT_DEADLINE_GRANTED]: 'STATEMENT_DEADLINES',
  [VerdictAppealStatus.COURT_SESSION_SCHEDULED]: 'SCHEDULED',
  [VerdictAppealStatus.POSTPONED]: 'POSTPONED',
  [VerdictAppealStatus.UNDER_ADVISEMENT]: 'UNDER_ADVISEMENT',
  [VerdictAppealStatus.COMPLETED]: 'UNDER_ADVISEMENT',
}

// An appeal that is completed, or that was withdrawn: nothing about its
// progress or its calendar is current any more. An appeal the court has
// confirmed but not completed is not over: outside the court it still reads as
// an appeal under advisement.
export const isVerdictAppealOver = (
  appealCase: Pick<AppealCase, 'appealState'>,
): boolean =>
  appealCase.appealState === AppealCaseState.COMPLETED ||
  appealCase.appealState === AppealCaseState.WITHDRAWN

// What the court of appeals confirms when it confirms how a verdict appeal
// ended, apart from the ruling document itself.
type ConfirmedVerdictAppealOutcome = Pick<
  AppealCase,
  | 'verdictAppealStatus'
  | 'appealRulingDecision'
  | 'appealRulingType'
  | 'appealConclusion'
  | 'appealRulingDate'
>

type ConfirmedVerdictAppealOutcomeUpdate = {
  [Key in keyof ConfirmedVerdictAppealOutcome]?:
    | ConfirmedVerdictAppealOutcome[Key]
    | null
}

const toComparable = (
  value: string | Date | null | undefined,
): string | number | null => {
  if (value === null || value === undefined) {
    return null
  }

  return value instanceof Date ? value.getTime() : value
}

// Whether an update changes any part of a verdict appeal's outcome that the
// court of appeals confirms. A field left out is no change, and neither is one
// sent again with the value already stored: the court's pages resend fields
// they did not touch. Dates are compared by the moment they name.
export const changesConfirmedVerdictAppealOutcome = (
  appealCase: ConfirmedVerdictAppealOutcome,
  update: ConfirmedVerdictAppealOutcomeUpdate,
): boolean => {
  const fields: (keyof ConfirmedVerdictAppealOutcome)[] = [
    'verdictAppealStatus',
    'appealRulingDecision',
    'appealRulingType',
    'appealConclusion',
    'appealRulingDate',
  ]

  return fields.some((field) => {
    const next = update[field]

    if (next === undefined) {
      return false
    }

    return toComparable(next) !== toComparable(appealCase[field])
  })
}

// The session the court of appeals holds next: the earliest one still ahead.
export const nextAppealCourtSession = (
  appealCase: Pick<AppealCase, 'courtSessions'>,
  now: Date,
): AppealCourtSession | undefined =>
  (appealCase.courtSessions ?? [])
    .filter((session) => session.sessionDate >= now)
    .sort((a, b) => a.sessionDate.getTime() - b.sessionDate.getTime())[0]

// The session a list shows for a verdict appeal, or 'POSTPONED' when the court
// of appeals has postponed it and there is none to show.
//
// The status the court has recorded decides, the way the district court's
// decision decides its court date: while the court is calling sessions, that
// is the next one, or the last one held when none is ahead - the status says
// the appeal is still on the calendar, which explains a date that has passed.
// Any other recorded status means no session is current. Until the court has
// recorded one, only a session still ahead is shown. An appeal the court has
// confirmed is under advisement for everyone outside the court, whatever
// status the court records on it afterwards, so it has no current session.
export const currentAppealCourtSession = (
  appealCase: Pick<
    AppealCase,
    'appealState' | 'verdictAppealStatus' | 'courtSessions'
  >,
  now: Date,
): AppealCourtSession | 'POSTPONED' | undefined => {
  if (
    isVerdictAppealOver(appealCase) ||
    appealCase.appealState === AppealCaseState.READY_TO_COMPLETE
  ) {
    return undefined
  }

  const next = nextAppealCourtSession(appealCase, now)

  switch (appealCase.verdictAppealStatus) {
    case undefined:
    case null:
      return next
    case VerdictAppealStatus.COURT_SESSION_SCHEDULED:
      return (
        next ??
        [...(appealCase.courtSessions ?? [])].sort(
          (a, b) => b.sessionDate.getTime() - a.sessionDate.getTime(),
        )[0]
      )
    case VerdictAppealStatus.POSTPONED:
      return 'POSTPONED'
    default:
      return undefined
  }
}

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

// A statement deadline is a day, stored as the midnight that day starts on,
// and the party has the whole of it: the deadline runs until the day is over.
export const isStatementDeadlineExpired = (
  deadline: Date,
  now: Date = new Date(Date.now()),
): boolean => now.getTime() >= deadline.getTime() + DAY_IN_MILLISECONDS

const isStatementDeadlineRunning = (deadline: Date, now: Date): boolean =>
  !isStatementDeadlineExpired(deadline, now)

export const verdictAppealProgress = (
  appealCase: Pick<
    AppealCase,
    | 'appealState'
    | 'verdictAppealStatus'
    | 'appealCaseNumber'
    | 'sentAppealSummonses'
    | 'courtSessions'
    | 'statementDeadlines'
  >,
  now: Date,
): VerdictAppealProgress | undefined => {
  if (appealCase.appealState === AppealCaseState.WITHDRAWN) {
    return undefined
  }

  // A completed appeal has its outcome released, so it is shown as completed.
  if (appealCase.appealState === AppealCaseState.COMPLETED) {
    return 'COMPLETED'
  }

  // An appeal the court has confirmed is not shown as concluded. This is read
  // by lists outside the court of appeals, and until the outcome is released
  // nothing about the appeal may change for anyone else, so it stays under
  // advisement - where a recorded status of completed leaves it too.
  if (appealCase.appealState === AppealCaseState.READY_TO_COMPLETE) {
    return 'UNDER_ADVISEMENT'
  }

  if (appealCase.verdictAppealStatus) {
    return recordedVerdictAppealProgress[appealCase.verdictAppealStatus]
  }

  if (nextAppealCourtSession(appealCase, now)) {
    return 'SCHEDULED'
  }

  if (
    (appealCase.statementDeadlines ?? []).some((statementDeadline) =>
      isStatementDeadlineRunning(statementDeadline.deadline, now),
    )
  ) {
    return 'STATEMENT_DEADLINES'
  }

  if (appealCase.appealCaseNumber) {
    return 'RECEIVED'
  }

  if ((appealCase.sentAppealSummonses ?? []).length > 0) {
    return 'SENT'
  }

  return undefined
}

export const hasStandingVerdictAppeal = (
  appealCase: Pick<AppealCase, 'appealEventLogs'>,
  defendantId: string,
  side: VerdictAppellantSide,
): boolean =>
  standingVerdictAppellants(appealCase).some(
    (appellant) =>
      appellant.defendantId === defendantId && appellant.side === side,
  )

// The defendants whose own (defence-side) verdict appeal stands.
export const standingVerdictAppellantIds = (
  appealCase: Pick<AppealCase, 'appealEventLogs'>,
): string[] =>
  standingVerdictAppellants(appealCase)
    .filter((appellant) => appellant.side === 'DEFENCE')
    .map((appellant) => appellant.defendantId)

// Resolves the appeal decision (Ákvörðun um kæru) recorded in court for the
// party the user acts for - the prosecution, or the specific defendant / civil
// claimant the defence user is the confirmed representative of. Used to decide
// what a user may do with an in-court ruling-order appeal (withdraw it, or - for
// the ACCEPT rule - whether it waived its appeal right).
export const findUserRulingOrderAppealDecision = (
  theCase: Case,
  rulingFileId: string,
  user: User,
): AppealDecision | undefined => {
  let partyRole: AppealDecisionPartyRole
  let defendantId: string | undefined
  let civilClaimantId: string | undefined

  if (isProsecutionUser(user)) {
    partyRole = AppealDecisionPartyRole.PROSECUTOR
  } else if (isDefenceUser(user)) {
    const defendant = theCase.defendants?.find(
      (d) =>
        d.isDefenderChoiceConfirmed &&
        d.defenderNationalId &&
        d.defenderNationalId === user.nationalId,
    )
    const civilClaimant = theCase.civilClaimants?.find(
      (c) =>
        c.isSpokespersonConfirmed &&
        c.spokespersonNationalId &&
        c.spokespersonNationalId === user.nationalId,
    )

    if (defendant) {
      partyRole = AppealDecisionPartyRole.DEFENDANT
      defendantId = defendant.id
    } else if (civilClaimant) {
      partyRole = AppealDecisionPartyRole.CIVIL_CLAIMANT
      civilClaimantId = civilClaimant.id
    } else {
      return undefined
    }
  } else {
    return undefined
  }

  return theCase.appealDecisions?.find(
    (appealDecision) =>
      appealDecision.rulingFileId === rulingFileId &&
      appealDecision.partyRole === partyRole &&
      (appealDecision.defendantId ?? null) === (defendantId ?? null) &&
      (appealDecision.civilClaimantId ?? null) === (civilClaimantId ?? null),
  )
}

// Every in-court appeal decision for this ruling that belongs to a party the
// user currently, and confirmedly, acts for: the prosecution's decision, or -
// for a defence user - the decision of every defendant / civil claimant they are
// the confirmed representative of. Unlike findUserRulingOrderAppealDecision
// (which resolves a single party) this covers a lawyer with several clients, so
// withdrawal can act on all of them at once, mirroring how an appeal is made for
// all represented parties.
export const userRulingOrderAppealDecisions = (
  theCase: Case,
  rulingFileId: string,
  user: User,
): AppealDecision[] => {
  const decisions = (theCase.appealDecisions ?? []).filter(
    (decision) => decision.rulingFileId === rulingFileId,
  )

  if (isProsecutionUser(user)) {
    return decisions.filter(
      (decision) => decision.partyRole === AppealDecisionPartyRole.PROSECUTOR,
    )
  }

  if (!isDefenceUser(user)) {
    return []
  }

  return decisions.filter((decision) => {
    if (
      decision.partyRole === AppealDecisionPartyRole.DEFENDANT &&
      decision.defendantId
    ) {
      return Defendant.isConfirmedDefenderOfDefendant(
        user.nationalId,
        theCase.defendants?.filter((d) => d.id === decision.defendantId),
      )
    }

    if (
      decision.partyRole === AppealDecisionPartyRole.CIVIL_CLAIMANT &&
      decision.civilClaimantId
    ) {
      return CivilClaimant.isConfirmedSpokespersonOfCivilClaimant(
        user.nationalId,
        theCase.civilClaimants?.filter(
          (c) => c.id === decision.civilClaimantId,
        ),
      )
    }

    return false
  })
}

// True when the ruling order was appealed in court - i.e. some party recorded a
// decision = APPEAL for it. Distinguishes in-court appeals (withdrawn per party)
// from out-of-court ones (a single appellant on the appeal case).
export const isInCourtRulingOrderAppeal = (
  theCase: Case,
  rulingFileId: string,
): boolean =>
  Boolean(
    theCase.appealDecisions?.some(
      (appealDecision) =>
        appealDecision.rulingFileId === rulingFileId &&
        appealDecision.decision === CaseAppealDecision.APPEAL,
    ),
  )

// True when any party the user acts for appealed this ruling order in court and
// has not yet withdrawn - i.e. the user may withdraw it. Resolves across every
// represented party, so a lawyer with several clients may withdraw as long as at
// least one of them still has a standing in-court appeal.
export const userHasActiveInCourtAppeal = (
  theCase: Case,
  rulingFileId: string,
  user: User,
): boolean =>
  userRulingOrderAppealDecisions(theCase, rulingFileId, user).some(
    (decision) =>
      decision.decision === CaseAppealDecision.APPEAL &&
      !decision.withdrawnDate,
  )

// The party that appealed a ruling in court, as recorded on the APPEALED event:
// the appellant's side (userRole) plus, for the defence, the specific party. The
// side is durable for display; the party (defendantId / civilClaimantId) is the
// durable authorization key that later dereferences to the party's *current*
// defender / spokesperson.
export interface InCourtAppellant {
  appellantRole: UserRole
  defendantId?: string
  civilClaimantId?: string
}

// Maps standing in-court APPEAL decisions to their appellants. Withdrawn
// decisions are skipped - a withdrawn party is no longer an appellant.
export const inCourtAppellantsFromDecisions = (
  decisions: AppealDecision[],
): InCourtAppellant[] =>
  decisions
    .filter((d) => d.decision === CaseAppealDecision.APPEAL && !d.withdrawnDate)
    .map((d) => {
      switch (d.partyRole) {
        case AppealDecisionPartyRole.PROSECUTOR:
          return { appellantRole: UserRole.PROSECUTOR }
        case AppealDecisionPartyRole.DEFENDANT:
          return {
            appellantRole: UserRole.DEFENDER,
            defendantId: d.defendantId,
          }
        case AppealDecisionPartyRole.CIVIL_CLAIMANT:
          return {
            appellantRole: UserRole.DEFENDER,
            civilClaimantId: d.civilClaimantId,
          }
      }
    })

// Builds an APPEALED event-log row for an appeal made in court. Unlike an
// out-of-court appeal - where the actor *is* the appellant - an in-court appeal
// is performed by the party but recorded by the court, so the two are split:
//   - userRole + defendantId / civilClaimantId identify who appealed (the
//     appellant's side and, for the defence, the party);
//   - the actor snapshot (userId / nationalId / name ...) identifies the court
//     user who confirmed the session, for display / audit only.
export const buildInCourtAppealedEvent = (params: {
  theCase: Case
  appealCase: AppealCase
  appellant: InCourtAppellant
  actor: User
}): Partial<AppealEventLog> => {
  const { theCase, appealCase, appellant, actor } = params

  return {
    caseId: theCase.id,
    appealCaseId: appealCase.id,
    eventType: AppealEventType.APPEALED,
    // Recorded, not derived: correction reconciliation may discard an in-court
    // appeal whose decision was corrected away, but must never discard an
    // out-of-court one, and the decision rows alone cannot tell them apart.
    appealOrigin: AppealOrigin.IN_COURT,
    userRole: appellant.appellantRole,
    defendantId: appellant.defendantId,
    civilClaimantId: appellant.civilClaimantId,
    userId: actor.id,
    nationalId: actor.nationalId,
    userName: actor.name,
    userTitle: actor.title,
    institutionName: actor.institution?.name,
  }
}

/**
 * The record of the court of appeals settling who represents one party in the
 * appeal.
 *
 * It exists for the letter of appointment, which is signed by whoever
 * confirmed the advocate and dated the day they did it - neither of which the
 * party row keeps. Only the latest such event per party is ever read, so an
 * advocate replaced later leaves nothing to clean up.
 *
 * userRole is the actor's own role here. The column usually carries the
 * appellant's side, but a confirmation has no appellant: it is an act of the
 * court, and the court is who it names.
 */
export const buildAdvocateConfirmedEvent = (params: {
  theCase: Case
  appealCase: AppealCase
  party: { defendantId?: string; civilClaimantId?: string }
  actor: User
}): Partial<AppealEventLog> => {
  const { theCase, appealCase, party, actor } = params

  return {
    caseId: theCase.id,
    appealCaseId: appealCase.id,
    eventType: AppealEventType.ADVOCATE_CONFIRMED,
    defendantId: party.defendantId,
    civilClaimantId: party.civilClaimantId,
    userRole: actor.role,
    userId: actor.id,
    nationalId: actor.nationalId,
    userName: actor.name,
    userTitle: actor.title,
    institutionName: actor.institution?.name,
  }
}

/**
 * The record of the court of appeals giving a party a deadline to file its
 * statement, or moving the deadline it had.
 *
 * The date itself lives on the appeal_statement_deadline row, which an
 * extension overwrites; the event keeps who did it and when, which the row
 * does not, and tells a first deadline from an extension, which the mails
 * word differently. As with the advocate confirmation, userRole is the
 * actor's own role: the deadline is an act of the court.
 */
export const buildStatementDeadlineEvent = (params: {
  theCase: Case
  appealCase: AppealCase
  party: AppealStatementParty
  actor: User
  extended: boolean
}): Partial<AppealEventLog> =>
  buildCourtPartyEvent({
    ...params,
    eventType: params.extended
      ? AppealEventType.STATEMENT_DEADLINE_EXTENDED
      : AppealEventType.STATEMENT_DEADLINE_SET,
  })

/**
 * The record of the court of appeals filing a party's statement on its
 * behalf, when the statement arrived outside the system.
 *
 * The same APPEAL_STATEMENT_SENT event the party itself would have written,
 * naming the party the same way, so everything that reads the event - the
 * deadline lock, the "skilað" line, the statement dates - sees no difference.
 * The actor snapshot is the court user's: the row says who filed it, the
 * party ids say for whom.
 */
export const buildStatementFiledEvent = (params: {
  theCase: Case
  appealCase: AppealCase
  party: AppealStatementParty
  actor: User
}): Partial<AppealEventLog> =>
  buildCourtPartyEvent({
    ...params,
    eventType: AppealEventType.APPEAL_STATEMENT_SENT,
  })

// An event of the court about one party: the party ids as given, the actor
// snapshot the court user's own.
const buildCourtPartyEvent = (params: {
  theCase: Case
  appealCase: AppealCase
  party: AppealStatementParty
  actor: User
  eventType: AppealEventType
}): Partial<AppealEventLog> => {
  const { theCase, appealCase, party, actor, eventType } = params

  return {
    caseId: theCase.id,
    appealCaseId: appealCase.id,
    eventType,
    defendantId: party.defendantId ?? undefined,
    civilClaimantId: party.civilClaimantId ?? undefined,
    userRole: actor.role,
    userId: actor.id,
    nationalId: actor.nationalId,
    userName: actor.name,
    userTitle: actor.title,
    institutionName: actor.institution?.name,
  }
}

/**
 * Whether an update puts a different advocate on a party than the one already
 * there.
 *
 * Only a field the update actually carries counts: a PATCH that leaves the
 * name out is not changing it, and one that repeats the same name is not
 * either.
 *
 * Used to take a confirmation back when the advocate under it changes. A
 * confirmation names a person, and the letter of appointment is signed and
 * dated from the event that confirmation wrote - so a row left confirmed under
 * a new name would print the new advocate over the old signatory and date.
 * The screen already makes the court confirm again; this is the same rule
 * where the screen cannot reach.
 */
export const namesADifferentAdvocate = (
  current: { name?: string | null; nationalId?: string | null },
  update: { name?: string | null; nationalId?: string | null },
): boolean =>
  (update.name !== undefined && update.name !== current.name) ||
  (update.nationalId !== undefined && update.nationalId !== current.nationalId)

/**
 * The confirmation that currently stands for one party, which is what the
 * letter of appointment is written from: its signatory and its date.
 *
 * Only the latest matters. An advocate replaced later is simply superseded -
 * nothing tracks the ones before, by design - so the letter always reproduces
 * the appointment in force.
 */
export const latestAdvocateConfirmedEvent = (
  appealCase: Pick<AppealCase, 'appealEventLogs'>,
  party: { defendantId?: string; civilClaimantId?: string },
): AppealEventLog | undefined =>
  (appealCase.appealEventLogs ?? [])
    .filter(
      (eventLog) =>
        eventLog.eventType === AppealEventType.ADVOCATE_CONFIRMED &&
        (party.defendantId
          ? eventLog.defendantId === party.defendantId
          : Boolean(party.civilClaimantId) &&
            eventLog.civilClaimantId === party.civilClaimantId),
    )
    .reduce<AppealEventLog | undefined>(
      (latest, eventLog) =>
        !latest || eventLog.created > latest.created ? eventLog : latest,
      undefined,
    )

// An APPEALED event for an appeal the party filed itself, outside the court
// record. Such an appellant has no decision = APPEAL row - they appealed because
// they postponed in court - so it must never be inferred from the decision rows
// that they did not appeal.
//
// Deliberately "not provably in court" rather than "is out of court". The
// appeal_event_log_appeal_origin_check constraint guarantees every APPEALED row
// has an origin, so in practice the two are the same test. The bias is kept
// because the failure modes are not symmetric: mistaking an out-of-court appeal
// for an in-court one lets reconciliation delete a real appeal and the filings
// made for it, while the reverse only leaves a stale appeal case behind for
// someone to clear up.
export const isOutOfCourtAppealEvent = (event: AppealEventLog): boolean =>
  event.eventType === AppealEventType.APPEALED &&
  event.appealOrigin !== AppealOrigin.IN_COURT

// Whether any party appealed outside the court record. Correcting the court
// record cannot remove such an appeal, so the appeal case must survive
// reconciliation even when no in-court appeal remains.
export const hasOutOfCourtAppeal = (events: AppealEventLog[]): boolean =>
  events.some(isOutOfCourtAppealEvent)

// Whether the user is an appellant of this appeal case, read from the APPEALED
// event log rather than the frozen appealed_by_national_id. Authorization keys
// on the *current* representative, so an appeal survives a defender swap:
//   - prosecution: a prosecution-side APPEALED event exists;
//   - indictment defence: the user is the current confirmed defender /
//     spokesperson of a party (defendant / civil claimant) that has an APPEALED
//     event;
//   - request-case defence is collective (no party on the event), so it resolves
//     to any current defender registered on a defendant of the case.
// This does not cover in-court ruling-order appeals - their live per-party
// withdrawal state is on the decision row (see userHasActiveInCourtAppeal), which
// the event log only catches up to on session confirmation.
export const userIsAppellant = (
  theCase: Pick<Case, 'type' | 'defendants' | 'civilClaimants'>,
  appealCase: Pick<AppealCase, 'appealEventLogs'>,
  user: User,
): boolean => {
  const appealedEvents = (appealCase.appealEventLogs ?? []).filter(
    (eventLog) => eventLog.eventType === AppealEventType.APPEALED,
  )

  if (appealedEvents.length === 0) {
    return false
  }

  if (isProsecutionUser(user)) {
    return appealedEvents.some((eventLog) =>
      prosecutionRoles.includes(eventLog.userRole),
    )
  }

  if (!isDefenceUser(user)) {
    return false
  }

  const defenceAppealed = appealedEvents.some(
    (eventLog) => !prosecutionRoles.includes(eventLog.userRole),
  )

  if (isRequestCase(theCase.type)) {
    // Collective defence: no party on the event, so authorize any current
    // defender registered on a defendant of the case.
    return (
      defenceAppealed &&
      isDefenderOfRequestCaseDefendant(user.nationalId, theCase.defendants)
    )
  }

  // Indictment defence: the user must be the current confirmed representative of
  // a party (defendant / civil claimant) that appealed — district or court of
  // appeals confirmation. Resolving live against the case follows defender /
  // spokesperson reassignment. A prosecution event names a defendant too - the
  // one whose verdict the prosecution appealed - and that does not make the
  // defendant's defender an appellant.
  return appealedEvents.some((eventLog) => {
    if (prosecutionRoles.includes(eventLog.userRole)) {
      return false
    }

    if (eventLog.defendantId) {
      const defendants = theCase.defendants?.filter(
        (d) => d.id === eventLog.defendantId,
      )

      return Boolean(
        Defendant.isConfirmedDefenderOfDefendant(user.nationalId, defendants) ||
          Defendant.isConfirmedAppealDefenderOfDefendant(
            user.nationalId,
            defendants,
          ),
      )
    }

    if (eventLog.civilClaimantId) {
      const civilClaimants = theCase.civilClaimants?.filter(
        (c) => c.id === eventLog.civilClaimantId,
      )

      return Boolean(
        CivilClaimant.isConfirmedSpokespersonOfCivilClaimant(
          user.nationalId,
          civilClaimants,
        ) ||
          CivilClaimant.isConfirmedAppealSpokespersonOfCivilClaimant(
            user.nationalId,
            civilClaimants,
          ),
      )
    }

    return false
  })
}

// The national ids of the *current* representatives (defender / spokesperson) of
// the defence parties that appealed, taken from the APPEALED event log. Used to
// exclude the appellant from appeal notifications - the same "don't notify who
// just appealed" rule as before, but resolved to the current representative
// rather than a frozen national id, and covering every appellant when several
// parties appealed in court.
export const appellantRepresentativeNationalIds = (
  theCase: Case,
  appealCase: AppealCase,
): Set<string> => {
  const nationalIds = new Set<string>()

  for (const eventLog of appealCase.appealEventLogs ?? []) {
    // A prosecution verdict appeal names the defendant whose verdict it
    // appeals; that defendant's defender is the one to notify, not an appellant.
    if (
      eventLog.eventType !== AppealEventType.APPEALED ||
      prosecutionRoles.includes(eventLog.userRole)
    ) {
      continue
    }

    if (eventLog.defendantId) {
      const defendant = theCase.defendants?.find(
        (d) => d.id === eventLog.defendantId,
      )
      if (defendant?.defenderNationalId) {
        nationalIds.add(defendant.defenderNationalId)
      }
    }

    if (eventLog.civilClaimantId) {
      const civilClaimant = theCase.civilClaimants?.find(
        (c) => c.id === eventLog.civilClaimantId,
      )
      if (civilClaimant?.spokespersonNationalId) {
        nationalIds.add(civilClaimant.spokespersonNationalId)
      }
    }
  }

  return nationalIds
}

// Whether the user may withdraw a case-level appeal (request case or dismissed
// indictment). Being an appellant (userIsAppellant) is necessary but not
// sufficient for the defence on a request case: a request case has a single
// collective appeal, and the prosecution's appeal takes precedence, so the
// defence cannot withdraw a shared appeal the prosecution also made - only the
// prosecution can. This precedence is specific to withdrawal (the defence is
// still a full appellant for everything else, e.g. file access), so it lives
// here rather than in userIsAppellant, and is used by both the withdrawal guard
// and the case tables' cancel-appeal action so they stay in sync.
export const canWithdrawCaseLevelAppeal = (
  theCase: Pick<Case, 'type' | 'defendants' | 'civilClaimants'>,
  appealCase: Pick<AppealCase, 'appealEventLogs'>,
  user: User,
): boolean => {
  if (!userIsAppellant(theCase, appealCase, user)) {
    return false
  }

  if (isRequestCase(theCase.type) && isDefenceUser(user)) {
    const prosecutionAppealed = (appealCase.appealEventLogs ?? []).some(
      (eventLog) =>
        eventLog.eventType === AppealEventType.APPEALED &&
        prosecutionRoles.includes(eventLog.userRole),
    )

    if (prosecutionAppealed) {
      return false
    }
  }

  return true
}

const isAppealableDecision = (decision?: CaseAppealDecision | null) => {
  if (!decision) {
    return false
  }
  return [
    CaseAppealDecision.POSTPONE,
    CaseAppealDecision.NOT_APPLICABLE,
  ].includes(decision)
}

export interface CaseLevelAppealInfo {
  hasBeenAppealed?: boolean
  canBeAppealed?: boolean
  canProsecutorAppeal?: boolean
  canDefenderAppeal?: boolean
  appealDeadline?: Date
  isAppealDeadlineExpired?: boolean
}

// A case-level party's in-court appeal decision + announcement (the prosecution
// or the collective defence) now lives on the appeal_decision rows
// (ruling_file_id NULL) - the accused/prosecutor appeal decision and
// announcement case columns have been dropped, so read them from there.
export const caseLevelAppealDecisionRow = (
  theCase: Case,
  partyRole: AppealDecisionPartyRole,
) =>
  theCase.appealDecisions?.find(
    (decision) => !decision.rulingFileId && decision.partyRole === partyRole,
  )

export const getRequestCaseLevelAppealInfo = (
  theCase: Case,
): CaseLevelAppealInfo => {
  const { rulingDate, isCompletedWithoutRuling } = theCase
  const accusedAppealDecision = caseLevelAppealDecisionRow(
    theCase,
    AppealDecisionPartyRole.DEFENDANT,
  )?.decision
  const prosecutorAppealDecision = caseLevelAppealDecisionRow(
    theCase,
    AppealDecisionPartyRole.PROSECUTOR,
  )?.decision
  const { appealState } = theCase.appealCase ?? {}

  if (!rulingDate) {
    return {}
  }

  const didProsecutorAcceptInCourt =
    prosecutorAppealDecision === CaseAppealDecision.ACCEPT
  const didAccusedAcceptInCourt =
    accusedAppealDecision === CaseAppealDecision.ACCEPT
  const didAllAcceptInCourt =
    didProsecutorAcceptInCourt && didAccusedAcceptInCourt

  const hasBeenAppealed = Boolean(appealState) && !didAllAcceptInCourt
  const canBeAppealed = Boolean(
    !hasBeenAppealed &&
      !isCompletedWithoutRuling &&
      (isAppealableDecision(accusedAppealDecision) ||
        isAppealableDecision(prosecutorAppealDecision)),
  )
  const canProsecutorAppeal =
    canBeAppealed && isAppealableDecision(prosecutorAppealDecision)
  const canDefenderAppeal =
    canBeAppealed && isAppealableDecision(accusedAppealDecision)
  const appealDeadline = getAppealDeadlineDate(rulingDate)
  const isAppealDeadlineExpired = Date.now() >= appealDeadline.getTime()

  return {
    hasBeenAppealed,
    canBeAppealed,
    canProsecutorAppeal,
    canDefenderAppeal,
    appealDeadline,
    isAppealDeadlineExpired,
  }
}

export const getIndictmentCaseLevelAppealInfo = (
  theCase: Case,
): CaseLevelAppealInfo => {
  if (
    theCase.indictmentRulingDecision !==
      CaseIndictmentRulingDecision.DISMISSAL ||
    !theCase.rulingDate
  ) {
    return {}
  }

  const { appealState } = theCase.appealCase ?? {}
  const hasBeenAppealed = Boolean(appealState)
  const canBeAppealed = !hasBeenAppealed
  const appealDeadline = getAppealDeadlineDate(theCase.rulingDate)
  const isAppealDeadlineExpired = Date.now() >= appealDeadline.getTime()

  return {
    hasBeenAppealed,
    canBeAppealed,
    canProsecutorAppeal: canBeAppealed,
    canDefenderAppeal: canBeAppealed,
    appealDeadline,
    isAppealDeadlineExpired,
  }
}

export const getCaseLevelAppealInfo = (theCase: Case): CaseLevelAppealInfo => {
  return isRequestCase(theCase.type)
    ? getRequestCaseLevelAppealInfo(theCase)
    : getIndictmentCaseLevelAppealInfo(theCase)
}
