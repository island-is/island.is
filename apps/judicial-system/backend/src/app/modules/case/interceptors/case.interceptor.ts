import { from } from 'rxjs'
import { map, switchMap } from 'rxjs/operators'

import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common'

import {
  AppealCaseState,
  AppealDecisionPartyRole,
  AppealEventType,
  CaseAppealDecision,
  CaseFileCategory,
  CaseFileState,
  CaseIndictmentRulingDecision,
  CaseState,
  completedRequestCaseStates,
  DefendantEventType,
  EventType,
  getAppealDeadlineDate,
  getDefendantServiceDate,
  getIndictmentAppealDeadline,
  getIndictmentVerdictAppealDeadlineStatus,
  getStatementDeadline,
  hasDatePassed,
  isCompletedCase,
  isDefenceUser,
  isDistrictCourtUser,
  isIndictmentCase,
  isPrisonSystemUser,
  isProsecutionUser,
  isRequestCase,
  prosecutionRoles,
  RequestSharedWithDefender,
  ServiceRequirement,
  User,
  UserRole,
  verdictAppealStatementFileCategories,
} from '@island.is/judicial-system/types'

import { getRequestTransaction } from '../../../middleware'
import {
  getVerdictAppealOutcomeOverride,
  hasOutOfCourtAppeal,
  // Whole-day rule for midnight verdict-appeal statement deadlines. Distinct
  // from the local `isStatementDeadlineExpired` in getAppealCaseInfo, which
  // uses an exact-instant comparison for ruling-appeal statement deadlines.
  isStatementDeadlineExpired as isMidnightStatementDeadlineExpired,
  resolveDefenceParties,
} from '../../appeal-case'
import { getMostPermissiveRequestSharedWithDefenderForNationalId } from '../../defendant/requestSharedWithDefender.logic'
import {
  canUserAccessCaseFileCategory,
  isRulingOrderInConfirmedCourtSession,
} from '../../file/guards/caseFileCategory'
import { canDefenceUserViewCivilClaimCaseFile } from '../../file/guards/civilClaimFileVisibility'
import {
  AppealCase,
  AppealEventLog,
  Case,
  CaseFile,
  CaseRepositoryService,
  CaseString,
  CivilClaimant,
  DateLog,
  Defendant,
  DefendantEventLog,
  EventLog,
} from '../../repository'

// ---------------------------------------------------------------------------
// Appeal-info computation
//
// Pre-appeal info (deadlines, hasBeenAppealed, canBeAppealed) lives on the
// entity that gets appealed:
//   - case-level appeals → on the Case
//   - ruling-order appeals → on the COURT_INDICTMENT_RULING_ORDER CaseFile
// Post-appeal info (appellant identity, statement deadline) lives on the
// AppealCase row — same shape for both case-level and ruling-order appeals.
// `hasBeenAppealed` is duplicated on the appealable entity for UI convenience.
// ---------------------------------------------------------------------------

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
const caseLevelAppealDecisionRow = (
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

export interface AppealCaseInfo {
  appealedByRole?: UserRole
  appealedByDefendantId?: string
  appealedByCivilClaimantId?: string
  appealedDate?: Date
  appealedInCourt?: boolean
  appealedOutOfCourt?: boolean
  statementDeadline?: Date
  isStatementDeadlineExpired?: boolean
}

// The defence party (defendant / civil claimant) that appealed out of court, from
// the APPEALED event log. Replaces the frozen appealedByNationalId as the way the
// web names the appellant and gates its appeal files - the web resolves the
// party's *current* defender / spokesperson. Empty for prosecution appeals (no
// party on the event) and for request-case collective defence (no party either);
// in-court appeals are handled by the caller (appealedInCourt), matching the old
// single-valued national id, which was null for them.
export const getAppealedByPartyFromEvents = (
  appealCase: AppealCase,
): { appealedByDefendantId?: string; appealedByCivilClaimantId?: string } => {
  const appealedEvent = (appealCase.appealEventLogs ?? []).find(
    (eventLog) =>
      eventLog.eventType === AppealEventType.APPEALED &&
      (eventLog.defendantId || eventLog.civilClaimantId),
  )

  return {
    appealedByDefendantId: appealedEvent?.defendantId,
    appealedByCivilClaimantId: appealedEvent?.civilClaimantId,
  }
}

// The appellant's side as recorded on the APPEALED event log. Every appeal
// registers one - out-of-court via registerAppellant, in-court via the
// session-confirmation dual-write, historical rows via backfill. Prosecutor
// precedence covers the case where several parties appealed in court; that only
// affects in-court appeals, which are displayed as "Kært í þinghaldi" without
// naming a side, so the single out-of-court appellant is always shown exactly.
const getAppealedByRoleFromEvents = (
  appealCase: AppealCase,
): UserRole | undefined => {
  const appealedEvents = (appealCase.appealEventLogs ?? []).filter(
    (eventLog) => eventLog.eventType === AppealEventType.APPEALED,
  )

  if (appealedEvents.length === 0) {
    return undefined
  }

  return appealedEvents.some((eventLog) =>
    prosecutionRoles.includes(eventLog.userRole),
  )
    ? UserRole.PROSECUTOR
    : UserRole.DEFENDER
}

export const getAppealCaseInfo = (
  appealCase: AppealCase,
  theCase: Case,
): AppealCaseInfo => {
  const { appealReceivedByCourtDate, rulingFileId } = appealCase

  // The time of appeal is read straight from the appeal case's own appeal_date
  // column (populated on every appeal-creation path + backfilled), rather than
  // derived from the legacy per-side postponed-date columns (case-level) or the
  // row's `created` timestamp (ruling-order).
  const appealedDate = appealCase.appealDate

  // The appellant's side is read from the APPEALED event log - every appeal now
  // registers one (out-of-court, in-court dual-write, and historical backfill).
  const appealedByRole = getAppealedByRoleFromEvents(appealCase)

  // True when the ruling order was appealed in court ("Kært í þinghaldi") -
  // i.e. a party recorded a decision = APPEAL for it in the court record. The
  // court of appeals shows this without naming who appealed.
  const appealedInCourt = Boolean(
    rulingFileId &&
      theCase.appealDecisions?.some(
        (decision) =>
          decision.rulingFileId === rulingFileId &&
          decision.decision === CaseAppealDecision.APPEAL,
      ),
  )

  // The appellant party is only meaningful for a single out-of-court appellant;
  // in-court appeals name no one ("Kært í þinghaldi"), matching the old
  // appealedByNationalId which was null for them.
  const { appealedByDefendantId, appealedByCivilClaimantId } = appealedInCourt
    ? {}
    : getAppealedByPartyFromEvents(appealCase)

  // A party filed this appeal itself rather than it being recorded in the court
  // record. Read from the event origin, so it is meaningful for case-level
  // appeals too - unlike appealedInCourt above, which is derived from the ruling's
  // decision rows and is therefore always false without a ruling file. The court
  // record cannot take such an appeal away, so the appeal decision UI locks on it.
  const appealedOutOfCourt = hasOutOfCourtAppeal(
    appealCase.appealEventLogs ?? [],
  )

  let statementDeadline: Date | undefined
  let isStatementDeadlineExpired: boolean | undefined
  if (appealReceivedByCourtDate) {
    statementDeadline = getStatementDeadline(appealReceivedByCourtDate)
    isStatementDeadlineExpired = Date.now() >= statementDeadline.getTime()
  }

  return {
    appealedByRole,
    appealedByDefendantId,
    appealedByCivilClaimantId,
    appealedDate,
    appealedInCourt,
    appealedOutOfCourt,
    statementDeadline,
    isStatementDeadlineExpired,
  }
}

export interface AppealCaseStatementDates {
  prosecutorStatementDate?: Date
  defendantStatementDate?: Date
  defendantStatementDates?: { defendantId: string; statementDate: Date }[]
  civilClaimantStatementDates?: {
    civilClaimantId: string
    statementDate: Date
  }[]
}

export const getAppealCaseStatementDates = (
  appealCase: AppealCase,
  theCase: Case,
): AppealCaseStatementDates => {
  const eventLogs = appealCase.appealEventLogs

  if (isRequestCase(theCase.type)) {
    return {
      prosecutorStatementDate: AppealEventLog.getLatestDateByRole(
        AppealEventType.APPEAL_STATEMENT_SENT,
        prosecutionRoles,
        eventLogs,
      ),
      defendantStatementDate: AppealEventLog.getLatestDateByRole(
        AppealEventType.APPEAL_STATEMENT_SENT,
        UserRole.DEFENDER,
        eventLogs,
      ),
    }
  }

  // In an indictment case a statement is the party's it names, and the
  // prosecution's when it names none - the same rule hasFiledAppealStatement
  // applies - so a statement the court of appeals files on the prosecution's
  // behalf counts as the prosecution's, whatever role wrote it.
  return {
    prosecutorStatementDate: AppealEventLog.getLatestDateWithoutParty(
      AppealEventType.APPEAL_STATEMENT_SENT,
      eventLogs,
    ),
    defendantStatementDates: AppealEventLog.groupLatestByDefendant(
      AppealEventType.APPEAL_STATEMENT_SENT,
      eventLogs,
    ),
    civilClaimantStatementDates: AppealEventLog.groupLatestByCivilClaimant(
      AppealEventType.APPEAL_STATEMENT_SENT,
      eventLogs,
    ),
  }
}

export interface RulingOrderAppealInfo {
  hasBeenAppealed?: boolean
  canBeAppealed?: boolean
  appealDeadline?: Date
  isAppealDeadlineExpired?: boolean
}

export const getRulingOrderAppealInfo = (
  caseFile: CaseFile,
  theCase: Case,
): RulingOrderAppealInfo => {
  if (caseFile.category !== CaseFileCategory.COURT_INDICTMENT_RULING_ORDER) {
    return {}
  }

  const hasBeenAppealed = Boolean(
    theCase.rulingOrderAppealCases?.some((a) => a.rulingFileId === caseFile.id),
  )
  // Soft deadline — does not gate canBeAppealed; frontend warns visually.
  const canBeAppealed = !hasBeenAppealed && !isCompletedCase(theCase.state)

  // The ruling time and appeal deadline are based on the end date of the
  // confirmed court session the ruling order was added to.
  const confirmedCourtSession = theCase.courtSessions?.find(
    (session) => session.isConfirmed && session.rulingFileId === caseFile.id,
  )

  let appealDeadline: Date | undefined
  let isAppealDeadlineExpired: boolean | undefined
  if (confirmedCourtSession?.endDate) {
    appealDeadline = getAppealDeadlineDate(confirmedCourtSession.endDate)
    isAppealDeadlineExpired = Date.now() >= appealDeadline.getTime()
  }

  return {
    hasBeenAppealed,
    canBeAppealed,
    appealDeadline,
    isAppealDeadlineExpired,
  }
}

// ---------------------------------------------------------------------------
// Case type specific info
//
// Fields the web reads off every case but that are not stored on it: request
// cases get their nullable booleans defaulted and their validity evaluated on
// read, indictment cases get the verdict-appeal status aggregated over their
// defendants.
// ---------------------------------------------------------------------------

interface RequestCaseInfo {
  requestProsecutorOnlySession: boolean
  isClosedCourtHidden: boolean
  isHeightenedSecurityLevel: boolean
  isValidToDateInThePast?: boolean
}

export const getRequestCaseInfo = (theCase: Case): RequestCaseInfo => {
  return {
    requestProsecutorOnlySession: theCase.requestProsecutorOnlySession ?? false,
    isClosedCourtHidden: theCase.isClosedCourtHidden ?? false,
    isHeightenedSecurityLevel: theCase.isHeightenedSecurityLevel ?? false,
    isValidToDateInThePast: theCase.validToDate
      ? hasDatePassed(new Date(theCase.validToDate))
      : undefined,
  }
}

interface IndictmentInfo {
  indictmentAppealDeadline?: Date
  indictmentVerdictViewedByAll?: boolean
  indictmentVerdictAppealDeadlineExpired?: boolean
}

export const getIndictmentInfo = ({
  indictmentRulingDecision,
  rulingDate,
  defendants,
}: {
  indictmentRulingDecision?: CaseIndictmentRulingDecision
  rulingDate?: Date
  defendants?: Defendant[]
}): IndictmentInfo => {
  if (!rulingDate) {
    return {}
  }

  const isFine = indictmentRulingDecision === CaseIndictmentRulingDecision.FINE
  const isRuling =
    indictmentRulingDecision === CaseIndictmentRulingDecision.RULING

  const { deadlineDate: indictmentAppealDeadline } =
    getIndictmentAppealDeadline({ baseDate: new Date(rulingDate), isFine })

  const defendantVerdictInfo = defendants?.map((defendant) => ({
    canAppealVerdict: isRuling || isFine,
    // Only the latest verdict is relevant
    serviceDate: getDefendantServiceDate({
      verdict: defendant.verdicts?.[0],
      fallbackDate: rulingDate,
    }),
  }))

  const {
    isVerdictViewedByAllRequiredDefendants,
    hasVerdictAppealDeadlineExpiredForAll,
  } = getIndictmentVerdictAppealDeadlineStatus(defendantVerdictInfo, isFine)

  return {
    indictmentAppealDeadline,
    indictmentVerdictViewedByAll: isVerdictViewedByAllRequiredDefendants,
    indictmentVerdictAppealDeadlineExpired:
      hasVerdictAppealDeadlineExpiredForAll,
  }
}

// The states in which a request counts as shared with the defence, per the
// sharing option the prosecutor picked. A completed request is always shared.
const RequestSharedWithDefenderAllowedStates: {
  [key in RequestSharedWithDefender]: CaseState[]
} = {
  [RequestSharedWithDefender.READY_FOR_COURT]: [
    CaseState.SUBMITTED,
    CaseState.RECEIVED,
    ...completedRequestCaseStates,
  ],
  [RequestSharedWithDefender.COURT_DATE]: [
    CaseState.RECEIVED,
    ...completedRequestCaseStates,
  ],
  [RequestSharedWithDefender.NOT_SHARED]: completedRequestCaseStates,
}

export const canDefenderViewRequest = (
  theCase: Case,
  nationalId?: string | null,
) => {
  const requestSharedWithDefender =
    getMostPermissiveRequestSharedWithDefenderForNationalId(
      theCase.defendants,
      nationalId,
    )
  const { state } = theCase

  if (!requestSharedWithDefender) {
    return false
  }

  const allowedStates =
    RequestSharedWithDefenderAllowedStates[requestSharedWithDefender]

  return Boolean(
    state &&
      allowedStates?.includes(state) &&
      (requestSharedWithDefender !== RequestSharedWithDefender.COURT_DATE ||
        isCompletedCase(state) ||
        Boolean(DateLog.arraignmentDate(theCase.dateLogs)?.date)),
  )
}

export const transformDefendants = ({
  defendants,
  indictmentRulingDecision,
  rulingDate,
}: {
  defendants?: Defendant[]
  indictmentRulingDecision?: CaseIndictmentRulingDecision
  rulingDate?: Date
}) => {
  return defendants?.map((defendant) => {
    // Only the latest verdict is relevant
    const { verdicts } = defendant
    const verdict = verdicts?.[0]
    const isServiceRequired =
      verdict?.serviceRequirement === ServiceRequirement.REQUIRED
    const isFine =
      indictmentRulingDecision === CaseIndictmentRulingDecision.FINE

    const baseDate = isServiceRequired ? verdict.serviceDate : rulingDate
    const appealDeadlineResult = baseDate
      ? getIndictmentAppealDeadline({
          baseDate: new Date(baseDate),
          isFine,
        })
      : undefined
    const appealDeadline = appealDeadlineResult?.deadlineDate
    const isAppealDeadlineExpired =
      appealDeadlineResult?.isDeadlineExpired ?? false
    const indictmentCancelledOrDismissedEventLog =
      DefendantEventLog.getEventLogByEventType(
        [
          DefendantEventType.INDICTMENT_CANCELLED,
          DefendantEventType.INDICTMENT_DISMISSED,
        ],
        defendant.eventLogs,
      )
    const indictmentCancelledOrDismissedState =
      indictmentCancelledOrDismissedEventLog
        ? {
            type:
              indictmentCancelledOrDismissedEventLog.eventType ===
              DefendantEventType.INDICTMENT_CANCELLED
                ? CaseIndictmentRulingDecision.CANCELLATION
                : CaseIndictmentRulingDecision.DISMISSAL,
            time: indictmentCancelledOrDismissedEventLog.created,
          }
        : undefined

    return {
      ...defendant.toJSON(),
      policeCaseNumbers: defendant.policeCaseNumbers,
      ...(verdict
        ? {
            verdict: {
              ...verdict.toJSON(),
              verdictDeliveredToNationalCommissionersOffice:
                DefendantEventLog.getEventLogDateByEventType(
                  DefendantEventType.VERDICT_DELIVERED_TO_NATIONAL_COMMISSIONERS_OFFICE,
                  defendant.eventLogs,
                ),
            },
          }
        : {}),
      verdicts: undefined,
      verdictAppealDeadline: appealDeadline,
      isVerdictAppealDeadlineExpired: isAppealDeadlineExpired,
      sentToPrisonAdminDate: defendant.isSentToPrisonAdmin
        ? DefendantEventLog.getEventLogDateByEventType(
            DefendantEventType.SENT_TO_PRISON_ADMIN,
            defendant.eventLogs,
          )
        : undefined,
      closedWithoutEnforcementDate: defendant.isClosedWithoutEnforcement
        ? DefendantEventLog.getEventLogDateByEventType(
            DefendantEventType.CLOSED_WITHOUT_ENFORCEMENT,
            defendant.eventLogs,
          )
        : undefined,
      openedByPrisonAdminDate: DefendantEventLog.getEventLogDateByEventType(
        DefendantEventType.OPENED_BY_PRISON_ADMIN,
        defendant.eventLogs,
      ),
      indictmentCancelledOrDismissedState,
      connectedCases: defendant.connectedCases ?? [],
    }
  })
}

export const transformCivilClaimants = ({
  civilClaimants,
}: {
  civilClaimants?: CivilClaimant[]
}) => {
  return civilClaimants?.map((civilClaimant) => civilClaimant.toJSON())
}

const transformCaseRepresentatives = (
  theCase: Case,
  user: User | undefined,
) => {
  const { prosecutor, civilClaimants } = theCase
  const prosecutorRepresentativeProps =
    prosecutor?.name && prosecutor?.nationalId
      ? {
          name: prosecutor.name,
          nationalId: prosecutor.nationalId,
          caseFileCategory: CaseFileCategory.PROSECUTOR_CASE_FILE,
        }
      : undefined

  const civilClaimantSpokespersons = civilClaimants?.map((civilClaimant) => {
    const { spokespersonName, spokespersonNationalId, spokespersonIsLawyer } =
      civilClaimant
    if (!spokespersonName) return undefined

    return {
      name: spokespersonName,
      nationalId: spokespersonNationalId,
      caseFileCategory: spokespersonIsLawyer
        ? CaseFileCategory.CIVIL_CLAIMANT_LEGAL_SPOKESPERSON_CASE_FILE
        : CaseFileCategory.CIVIL_CLAIMANT_SPOKESPERSON_CASE_FILE,
    }
  })

  const defendantsAndDefenders = theCase.defendants?.flatMap((defendant) => {
    const defendantAndDefender = [
      {
        name: defendant.name ?? '',
        nationalId: defendant.nationalId,
        caseFileCategory: CaseFileCategory.INDEPENDENT_DEFENDANT_CASE_FILE,
      },
    ]
    if (defendant.defenderName) {
      defendantAndDefender.push({
        name: defendant.defenderName ?? '',
        nationalId: defendant.defenderNationalId,
        caseFileCategory: CaseFileCategory.DEFENDANT_CASE_FILE,
      })
    }
    return defendantAndDefender
  })

  // Only district court users may attribute viðbótargögn to the court.
  const courtRepresentative = isDistrictCourtUser(user)
    ? {
        name: 'Dómari',
        caseFileCategory: CaseFileCategory.COURT_CASE_FILE,
      }
    : undefined

  return [
    prosecutorRepresentativeProps,
    ...(civilClaimantSpokespersons ? civilClaimantSpokespersons : []),
    ...(defendantsAndDefenders ? defendantsAndDefenders : []),
    courtRepresentative,
  ].filter((representative) => !!representative)
}

const getDefenceUserVerdictAppealPartyIds = (
  theCase: Case,
  nationalId: string,
): { defendantIds: Set<string>; civilClaimantIds: Set<string> } => {
  const defendantIds = new Set<string>()
  const civilClaimantIds = new Set<string>()

  for (const party of resolveDefenceParties(theCase, nationalId)) {
    if (party.defendantId) {
      defendantIds.add(party.defendantId)
    }
    if (party.civilClaimantId) {
      civilClaimantIds.add(party.civilClaimantId)
    }
  }

  return { defendantIds, civilClaimantIds }
}

const getDefenceUserRepresentedDefendantIds = (
  theCase: Case,
  nationalId: string,
): Set<string> => {
  const defendantIds = new Set<string>()

  if (!isIndictmentCase(theCase.type)) {
    return defendantIds
  }

  for (const defendant of theCase.defendants ?? []) {
    const isDistrictDefender = defendant.defenderNationalId === nationalId
    const isAppealDefender = Defendant.isConfirmedAppealDefenderOfDefendant(
      nationalId,
      [defendant],
    )

    if (defendant.id && (isDistrictDefender || isAppealDefender)) {
      defendantIds.add(defendant.id)
    }
  }

  return defendantIds
}

// Verdict service and prison-admin enforcement history for a defendant the
// defence user does not represent. Leaving these event logs would recreate
// the same status the stripped dates hide.
const DEFENDANT_VERDICT_DETAIL_EVENT_TYPES = new Set<DefendantEventType>([
  DefendantEventType.VERDICT_SERVICE_CERTIFICATE_DELIVERED_TO_POLICE,
  DefendantEventType.VERDICT_DELIVERED_TO_NATIONAL_COMMISSIONERS_OFFICE,
  DefendantEventType.SENT_TO_PRISON_ADMIN,
  DefendantEventType.OPENED_BY_PRISON_ADMIN,
  DefendantEventType.CLOSED_WITHOUT_ENFORCEMENT,
])

const stripDefendantVerdictDetailsForDefenceUser = (
  defendants: ReturnType<typeof transformDefendants>,
  representedDefendantIds: Set<string>,
) =>
  defendants?.map((defendant) => {
    if (!defendant.id) {
      return defendant
    }

    if (representedDefendantIds.has(defendant.id)) {
      return defendant
    }

    return {
      ...defendant,
      verdict: undefined,
      verdictAppealDeadline: undefined,
      isVerdictAppealDeadlineExpired: undefined,
      sentToPrisonAdminDate: undefined,
      openedByPrisonAdminDate: undefined,
      closedWithoutEnforcementDate: undefined,
      eventLogs: defendant.eventLogs?.filter(
        (eventLog: { eventType: DefendantEventType }) =>
          !DEFENDANT_VERDICT_DETAIL_EVENT_TYPES.has(eventLog.eventType),
      ),
    }
  })

const isVerdictAppealPartyRow = (
  row: { defendantId?: string | null; civilClaimantId?: string | null },
  partyIds: { defendantIds: Set<string>; civilClaimantIds: Set<string> },
): boolean =>
  Boolean(
    (row.defendantId && partyIds.defendantIds.has(row.defendantId)) ||
      (row.civilClaimantId &&
        partyIds.civilClaimantIds.has(row.civilClaimantId)),
  )

// Prosecution APPEALED / APPEAL_WITHDRAWN rows for defendants still on the
// case — DefenderVerdictTimelineCard shows every defendant and needs these
// for the “Ákæruvaldið áfrýjaði …” bullet on co-defendants too.
const isProsecutionVerdictAppealTimelineEvent = (
  eventLog: AppealEventLog,
  theCase: Case,
): boolean => {
  if (
    (eventLog.eventType !== AppealEventType.APPEALED &&
      eventLog.eventType !== AppealEventType.APPEAL_WITHDRAWN) ||
    !eventLog.userRole ||
    !prosecutionRoles.includes(eventLog.userRole) ||
    !eventLog.defendantId
  ) {
    return false
  }

  return Boolean(
    theCase.defendants?.some(
      (defendant) => defendant.id === eventLog.defendantId,
    ),
  )
}

// Greinargerð overview lists every party's filed statement for defence users
// who can download appeal files. Deadlines stay own-party only; these SENT
// rows are the restricted filing-status signal that list needs (including
// co-defendants and unscoped prosecution filings). Legacy defender backfill
// names no party and must not count as the prosecution's.
const isVerdictAppealStatementFilingStatusEvent = (
  eventLog: AppealEventLog,
  theCase: Case,
): boolean => {
  if (eventLog.eventType !== AppealEventType.APPEAL_STATEMENT_SENT) {
    return false
  }

  if (!eventLog.defendantId && !eventLog.civilClaimantId) {
    return eventLog.userRole !== UserRole.DEFENDER
  }

  if (
    eventLog.defendantId &&
    theCase.defendants?.some(
      (defendant) => defendant.id === eventLog.defendantId,
    )
  ) {
    return true
  }

  return Boolean(
    eventLog.civilClaimantId &&
      theCase.civilClaimants?.some(
        (civilClaimant) => civilClaimant.id === eventLog.civilClaimantId,
      ),
  )
}

const shouldKeepVerdictAppealEventLogForDefenceUser = (
  eventLog: AppealEventLog,
  theCase: Case,
  partyIds: { defendantIds: Set<string>; civilClaimantIds: Set<string> },
): boolean =>
  isVerdictAppealPartyRow(eventLog, partyIds) ||
  isProsecutionVerdictAppealTimelineEvent(eventLog, theCase) ||
  isVerdictAppealStatementFilingStatusEvent(eventLog, theCase)

const serializeVerdictAppealStatementDeadline = (
  deadline: NonNullable<AppealCase['statementDeadlines']>[number],
) => ({
  ...deadline.toJSON(),
  // Whole-day rule: midnight rows stay open through the deadline date.
  isExpired: isMidnightStatementDeadlineExpired(new Date(deadline.deadline)),
})

const transformVerdictAppealCaseForUser = (
  appealCase: AppealCase,
  theCase: Case,
  defenceUser: User,
) => {
  const partyIds = getDefenceUserVerdictAppealPartyIds(
    theCase,
    defenceUser.nationalId,
  )

  return {
    ...appealCase.toJSON(),
    statementDeadlines: appealCase.statementDeadlines
      ?.filter((deadline) => isVerdictAppealPartyRow(deadline, partyIds))
      .map(serializeVerdictAppealStatementDeadline),
    // Own-party and prosecution timeline rows stay full. Co-party /
    // unscoped prosecution SENT rows are filing-status only — enough for
    // the overview list, without filer name/title/institution.
    appealEventLogs: appealCase.appealEventLogs
      ?.filter((eventLog) =>
        shouldKeepVerdictAppealEventLogForDefenceUser(
          eventLog,
          theCase,
          partyIds,
        ),
      )
      .map((eventLog) =>
        isVerdictAppealPartyRow(eventLog, partyIds) ||
        isProsecutionVerdictAppealTimelineEvent(eventLog, theCase)
          ? eventLog
          : {
              id: eventLog.id,
              eventType: eventLog.eventType,
              created: eventLog.created,
              userRole: eventLog.userRole,
              defendantId: eventLog.defendantId,
              civilClaimantId: eventLog.civilClaimantId,
            },
      ),
  }
}

const getDefenceUserDefendants = (
  theCase: Case,
  user: User,
): {
  defendants: Defendant[] | undefined
  allCancelledOrDismissed: boolean
  latestCancelledOrDismissedDate: Date | undefined
} => {
  // Request-case hearings cover all defendants together. Keep every defendant
  // visible to the logged-in defender (who may only represent one of them).
  // Indictment filtering below keys off isDefenderChoiceConfirmed, which R-cases
  // leave null — do not reuse that path for request cases.
  if (isRequestCase(theCase.type)) {
    return {
      defendants: theCase.defendants,
      allCancelledOrDismissed: false,
      latestCancelledOrDismissedDate: undefined,
    }
  }

  const isDistrictDefendant = (defendant: Defendant) =>
    Defendant.isConfirmedDefenderOfDefendant(user.nationalId, [defendant])

  const myDistrictDefendants = theCase.defendants?.filter(isDistrictDefendant)
  const myDefendants = theCase.defendants?.filter(
    (defendant) =>
      isDistrictDefendant(defendant) ||
      Defendant.isConfirmedAppealDefenderOfDefendant(user.nationalId, [
        defendant,
      ]),
  )

  if (!myDefendants?.length) {
    return {
      defendants: theCase.defendants,
      allCancelledOrDismissed: false,
      latestCancelledOrDismissedDate: undefined,
    }
  }

  // Cancelled/dismissed is evaluated across every represented defendant —
  // district and appeal. A dismissed district client must not complete the
  // case while an appeal-only client is still active.
  const cancelledOrDismissedEventLogs = myDefendants.map((defendant) =>
    DefendantEventLog.getEventLogByEventType(
      [
        DefendantEventType.INDICTMENT_CANCELLED,
        DefendantEventType.INDICTMENT_DISMISSED,
      ],
      defendant.eventLogs,
    ),
  )

  const allCancelledOrDismissed = cancelledOrDismissedEventLogs.every(Boolean)

  const latestCancelledOrDismissedDate = allCancelledOrDismissed
    ? cancelledOrDismissedEventLogs.reduce<Date | undefined>((latest, log) => {
        if (!log) return latest
        return !latest || log.created > latest ? log.created : latest
      }, undefined)
    : undefined

  // Appeal-only advocates must not see co-defendant rows. District defenders
  // keep the full list until every defendant they represent is cancelled or
  // dismissed.
  if (!myDistrictDefendants?.length) {
    return {
      defendants: myDefendants,
      allCancelledOrDismissed,
      latestCancelledOrDismissedDate,
    }
  }

  // A mixed district + appeal portfolio must keep every represented defendant
  // and drop co-defendants the user does not act for. District-only lawyers
  // still see the full list until their own clients are all cancelled.
  const hasAppealOnlyClients = myDefendants.some(
    (defendant) => !isDistrictDefendant(defendant),
  )

  return {
    defendants:
      allCancelledOrDismissed || hasAppealOnlyClients
        ? myDefendants
        : theCase.defendants,
    allCancelledOrDismissed,
    latestCancelledOrDismissedDate,
  }
}

// The court of appeals saves its ruling on the appeal case while writing it,
// so until the appeal case is completed the ruling is a draft and is withheld
// from defence users.
const getAppealRulingOverride = (appealCase: AppealCase, isDefence: boolean) =>
  isDefence && appealCase.appealState !== AppealCaseState.COMPLETED
    ? {
        appealRulingDecision: undefined,
        appealConclusion: undefined,
        appealRulingModifiedHistory: undefined,
        appealValidToDate: undefined,
        isAppealCustodyIsolation: undefined,
        appealIsolationToDate: undefined,
      }
    : {}

const transformCase = (
  theCase: Case,
  user: User | undefined,
  originalAncestorId?: string,
): Record<string, unknown> => {
  const isDefence = isDefenceUser(user)
  // Defence and prison system users are the only ones reaching this through the
  // limited access endpoints - no full access route admits their roles.
  const isLimitedAccess = isDefence || isPrisonSystemUser(user)
  const {
    defendants: transformedDefendants,
    allCancelledOrDismissed,
    latestCancelledOrDismissedDate,
  } = isDefence && user
    ? getDefenceUserDefendants(theCase, user)
    : {
        defendants: theCase.defendants,
        allCancelledOrDismissed: false,
        latestCancelledOrDismissedDate: undefined,
      }

  const stateOverride: { state?: CaseState; rulingDate?: Date } =
    isDefence && isIndictmentCase(theCase.type) && allCancelledOrDismissed
      ? {
          state: CaseState.COMPLETED,
          rulingDate: latestCancelledOrDismissedDate,
        }
      : {}

  // Derived off the ruling date the case is presented with, so a defence user
  // seeing a cancelled indictment as completed gets deadlines counted from the
  // cancellation rather than from a ruling date they never see.
  const caseTypeInfo = isRequestCase(theCase.type)
    ? getRequestCaseInfo(theCase)
    : getIndictmentInfo({
        indictmentRulingDecision: theCase.indictmentRulingDecision,
        rulingDate: stateOverride.rulingDate ?? theCase.rulingDate,
        defendants: transformedDefendants,
      })

  // Per-appeal statement dates are derived from each appeal's own event log,
  // never from the parent case's union — keeps attribution scoped to the row.
  const appealCaseOverride = theCase.appealCase
    ? {
        appealCase: {
          ...theCase.appealCase.toJSON(),
          ...getAppealCaseStatementDates(theCase.appealCase, theCase),
          ...getAppealCaseInfo(theCase.appealCase, theCase),
          ...getAppealRulingOverride(theCase.appealCase, isDefence),
          appealEventLogs: undefined,
        },
      }
    : {}

  const rulingOrderAppealCasesOverride = theCase.rulingOrderAppealCases
    ? {
        rulingOrderAppealCases: theCase.rulingOrderAppealCases.map((ac) => ({
          ...ac.toJSON(),
          ...getAppealCaseStatementDates(ac, theCase),
          ...getAppealCaseInfo(ac, theCase),
          ...getAppealRulingOverride(ac, isDefence),
          appealEventLogs: undefined,
        })),
      }
    : {}

  // Defence users only see their own parties' verdict-appeal deadlines and
  // event logs. An empty party filter would otherwise match prosecution rows
  // (null/null), and other defendants' greinargerðarfrest is not theirs.
  // Non-defence keeps every deadline, but still gets server `isExpired` so
  // the web does not fall back to the browser clock. Outcome masking spreads
  // last and leaves the statement deadlines as they are.
  const verdictAppealCaseOverride = theCase.verdictAppealCase
    ? {
        verdictAppealCase: {
          ...(isDefence && user
            ? transformVerdictAppealCaseForUser(
                theCase.verdictAppealCase,
                theCase,
                user,
              )
            : {
                ...theCase.verdictAppealCase.toJSON(),
                statementDeadlines:
                  theCase.verdictAppealCase.statementDeadlines?.map(
                    serializeVerdictAppealStatementDeadline,
                  ),
              }),
          ...getVerdictAppealOutcomeOverride(theCase.verdictAppealCase, user),
        },
      }
    : {}

  const caseLevelAppealInfo = getCaseLevelAppealInfo(theCase)
  const defenceVerdictAppealPartyIds =
    isDefence && user
      ? getDefenceUserVerdictAppealPartyIds(theCase, user.nationalId)
      : undefined
  const defenceRepresentedDefendantIds =
    isDefence && user
      ? getDefenceUserRepresentedDefendantIds(theCase, user.nationalId)
      : undefined
  const defendantsWithDefenceVerdictVisibility =
    isDefence &&
    isIndictmentCase(theCase.type) &&
    defenceRepresentedDefendantIds
      ? stripDefendantVerdictDetailsForDefenceUser(
          transformDefendants({
            defendants: transformedDefendants,
            indictmentRulingDecision: theCase.indictmentRulingDecision,
            // Same effective ruling date the case level uses, so defendant
            // deadlines never fall back to a ruling date the user is not
            // presented with.
            rulingDate: stateOverride.rulingDate ?? theCase.rulingDate,
          }),
          defenceRepresentedDefendantIds,
        )
      : transformDefendants({
          defendants: transformedDefendants,
          indictmentRulingDecision: theCase.indictmentRulingDecision,
          // Same effective ruling date the case level uses, so defendant
          // deadlines never fall back to a ruling date the user is not
          // presented with.
          rulingDate: stateOverride.rulingDate ?? theCase.rulingDate,
        })

  return {
    ...theCase.toJSON(),
    ...stateOverride,
    ...caseTypeInfo,
    ...caseLevelAppealInfo,
    // The in-court appeal decision + announcement columns were dropped; project
    // them from the case-level appeal_decision rows so the court record and
    // appeal-sections UI keep reading the same fields.
    accusedAppealDecision: caseLevelAppealDecisionRow(
      theCase,
      AppealDecisionPartyRole.DEFENDANT,
    )?.decision,
    prosecutorAppealDecision: caseLevelAppealDecisionRow(
      theCase,
      AppealDecisionPartyRole.PROSECUTOR,
    )?.decision,
    accusedAppealAnnouncement: caseLevelAppealDecisionRow(
      theCase,
      AppealDecisionPartyRole.DEFENDANT,
    )?.announcement,
    prosecutorAppealAnnouncement: caseLevelAppealDecisionRow(
      theCase,
      AppealDecisionPartyRole.PROSECUTOR,
    )?.announcement,
    ...appealCaseOverride,
    ...rulingOrderAppealCasesOverride,
    ...verdictAppealCaseOverride,
    defendants: defendantsWithDefenceVerdictVisibility,
    civilClaimants: transformCivilClaimants({
      civilClaimants: theCase.civilClaimants,
    }),
    caseFiles: theCase.caseFiles
      ?.filter((file) => canUserAccessCaseFileCategory(user, file.category))
      .filter(
        (file) =>
          // The user must be known
          user &&
          // Rejected files are only visible to relevant parties
          (file.state !== CaseFileState.REJECTED ||
            (file.category === CaseFileCategory.PROSECUTOR_CASE_FILE &&
              isProsecutionUser(user)) ||
            ((file.category === CaseFileCategory.DEFENDANT_CASE_FILE ||
              file.category ===
                CaseFileCategory.INDEPENDENT_DEFENDANT_CASE_FILE) &&
              Defendant.isConfirmedDefenderOfDefendant(
                user.nationalId,
                theCase.defendants,
              )) ||
            ((file.category ===
              CaseFileCategory.CIVIL_CLAIMANT_SPOKESPERSON_CASE_FILE ||
              file.category ===
                CaseFileCategory.CIVIL_CLAIMANT_LEGAL_SPOKESPERSON_CASE_FILE) &&
              CivilClaimant.isConfirmedSpokespersonOfCivilClaimant(
                user.nationalId,
                theCase.civilClaimants,
              )) ||
            (file.category === CaseFileCategory.COURT_CASE_FILE &&
              isDistrictCourtUser(user))),
      )
      .filter(
        (file) =>
          !isDefence ||
          canDefenceUserViewCivilClaimCaseFile(user?.nationalId, {
            category: file.category,
            civilClaimantId: file.civilClaimantId,
            defendants: theCase.defendants,
            civilClaimants: theCase.civilClaimants,
          }),
      )
      // A ruling order uploaded during the course of a case is hidden from
      // everyone except district-court users until it has been added to a
      // confirmed court session.
      .filter(
        (file) =>
          file.category !== CaseFileCategory.COURT_INDICTMENT_RULING_ORDER ||
          isDistrictCourtUser(user) ||
          isRulingOrderInConfirmedCourtSession(file.id, theCase.courtSessions),
      )
      .map((file) => {
        const json = {
          ...file.toJSON(),
          ...getRulingOrderAppealInfo(file, theCase),
        }

        // Co-party / prosecution greinargerð rows are listed for defence users
        // who can download appeal files. Drop filer identity so the overview
        // label cannot leak who uploaded another party's statement.
        if (
          defenceVerdictAppealPartyIds &&
          file.category &&
          verdictAppealStatementFileCategories.includes(file.category) &&
          !isVerdictAppealPartyRow(file, defenceVerdictAppealPartyIds)
        ) {
          return {
            ...json,
            submittedBy: undefined,
            fileRepresentative: undefined,
          }
        }

        return json
      }),
    caseRepresentatives: transformCaseRepresentatives(theCase, user),
    postponedIndefinitelyExplanation:
      CaseString.postponedIndefinitelyExplanation(theCase.caseStrings),
    civilDemands: CaseString.civilDemands(theCase.caseStrings),
    penalties:
      user && isProsecutionUser(user)
        ? CaseString.penalties(theCase.caseStrings)
        : null,
    reopenReason: CaseString.reopenReason(theCase.caseStrings),
    indictmentReviewReturnedExplanation:
      CaseString.indictmentReviewReturnedExplanation(theCase.caseStrings),
    caseSentToCourtDate: EventLog.getEventLogDateByEventType(
      [EventType.CASE_SENT_TO_COURT, EventType.INDICTMENT_CONFIRMED],
      theCase.eventLogs,
    ),
    indictmentReviewedDate: (() => {
      const reviewedDate = DefendantEventLog.getEventLogDateByEventType(
        DefendantEventType.INDICTMENT_REVIEWED,
        theCase.defendants?.flatMap((defendant) => defendant.eventLogs || []),
      )
      if (!reviewedDate) return undefined
      const reopenedDate = EventLog.getEventLogDateByEventType(
        EventType.INDICTMENT_REOPENED,
        theCase.eventLogs,
      )
      return reopenedDate && reopenedDate > reviewedDate
        ? undefined
        : reviewedDate
    })(),
    indictmentSentToPublicProsecutorDate: (() => {
      const sentDate = EventLog.getEventLogDateByEventType(
        EventType.INDICTMENT_SENT_TO_PUBLIC_PROSECUTOR,
        theCase.eventLogs,
      )
      if (!sentDate) return undefined
      const reopenedDate = EventLog.getEventLogDateByEventType(
        EventType.INDICTMENT_REOPENED,
        theCase.eventLogs,
      )
      return reopenedDate && reopenedDate > sentDate ? undefined : sentDate
    })(),
    defenceAppealResultAccessDate: EventLog.getEventLogDateByEventType(
      EventType.APPEAL_RESULT_ACCESSED,
      theCase.eventLogs,
      UserRole.DEFENDER,
    ),
    prosecutionAppealResultAccessDate: EventLog.getEventLogDateByEventType(
      EventType.APPEAL_RESULT_ACCESSED,
      theCase.eventLogs,
      UserRole.PROSECUTOR,
    ),
    prisonStaffAppealResultAccessDate: EventLog.getEventLogDateByEventType(
      EventType.APPEAL_RESULT_ACCESSED,
      theCase.eventLogs,
      UserRole.PRISON_SYSTEM_STAFF,
    ),
    requestCompletedDate: EventLog.getEventLogDateByEventType(
      EventType.REQUEST_COMPLETED,
      theCase.eventLogs,
    ),
    indictmentCompletedDate: EventLog.getEventLogDateByEventType(
      EventType.INDICTMENT_COMPLETED,
      theCase.eventLogs,
    ),
    eventLogs: undefined,
    // Prison system users should not see rulingModifiedHistory for request cases
    rulingModifiedHistory:
      isRequestCase(theCase.type) && isPrisonSystemUser(user)
        ? undefined
        : theCase.rulingModifiedHistory,
    // Nor why a request was resent, until the request itself is shared with them
    caseResentExplanation:
      isRequestCase(theCase.type) &&
      isLimitedAccess &&
      !canDefenderViewRequest(theCase, user?.nationalId)
        ? undefined
        : theCase.caseResentExplanation,
    parentCase: theCase.parentCase && transformCase(theCase.parentCase, user),
    childCase: theCase.childCase && transformCase(theCase.childCase, user),
    mergeCase: theCase.mergeCase && transformCase(theCase.mergeCase, user),
    mergedCases:
      theCase.mergedCases &&
      theCase.mergedCases.map((mergedCase) => transformCase(mergedCase, user)),
    splitCase: theCase.splitCase && transformCase(theCase.splitCase, user),
    splitCases:
      theCase.splitCases &&
      theCase.splitCases.map((splitCase) => transformCase(splitCase, user)),
    originalAncestorId,
  }
}

@Injectable()
export class CaseInterceptor implements NestInterceptor {
  constructor(private readonly caseRepositoryService: CaseRepositoryService) {}

  // Runs after the handler has returned and before the global
  // TransactionCommitInterceptor commits, so on a route whose guard locked
  // the case row in the request's transaction, that lock is still held here.
  // The read joins that transaction: outside it, it would need a second pool
  // connection while the requests holding the others are blocked on the
  // lock, and the pool wedges. Undefined on a route without a transaction.
  private async findOriginalAncestorId(theCase: Case): Promise<string> {
    const transaction = await getRequestTransaction()

    return this.caseRepositoryService.findOriginalAncestorId(theCase, {
      transaction,
    })
  }

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest()

    const user: User | undefined = request.user?.currentUser

    return next
      .handle()
      .pipe(
        switchMap((theCase: Case) =>
          from(this.findOriginalAncestorId(theCase)).pipe(
            map((originalAncestorId) =>
              transformCase(theCase, user, originalAncestorId),
            ),
          ),
        ),
      )
  }
}

@Injectable()
export class CasesInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest()

    const user: User | undefined = request.user?.currentUser

    return next
      .handle()
      .pipe(
        map((cases: Case[]) =>
          cases.map((theCase) => transformCase(theCase, user)),
        ),
      )
  }
}
