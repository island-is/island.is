export enum EventType {
  APPEAL_RESULT_ACCESSED = 'APPEAL_RESULT_ACCESSED',
  LOGIN = 'LOGIN',
  LOGIN_UNAUTHORIZED = 'LOGIN_UNAUTHORIZED',
  LOGIN_BYPASS = 'LOGIN_BYPASS',
  LOGIN_BYPASS_UNAUTHORIZED = 'LOGIN_BYPASS_UNAUTHORIZED',
  // This is when the indictment is confirmed by prosecution and sent to court.
  INDICTMENT_CONFIRMED = 'INDICTMENT_CONFIRMED',
  // Only used for the stamp on the ruling, not for calculating deadlines.
  INDICTMENT_COMPLETED = 'INDICTMENT_COMPLETED',
  CASE_SENT_TO_COURT = 'CASE_SENT_TO_COURT',
  CASE_RECEIVED_BY_COURT = 'CASE_RECEIVED_BY_COURT',
  INDICTMENT_SENT_TO_PUBLIC_PROSECUTOR = 'INDICTMENT_SENT_TO_PUBLIC_PROSECUTOR',
  INDICTMENT_CRIMINAL_RECORD_UPDATED_BY_COURT = 'INDICTMENT_CRIMINAL_RECORD_UPDATED_BY_COURT',
  COURT_DATE_SCHEDULED = 'COURT_DATE_SCHEDULED',
  REQUEST_COMPLETED = 'REQUEST_COMPLETED', // Request case is completed
  INDICTMENT_SPLIT_COMPLETED = 'INDICTMENT_SPLIT_COMPLETED',
  INDICTMENT_REOPENED = 'INDICTMENT_REOPENED',
  // An in-court ruling-order appeal was deleted because a confirmed court
  // session was corrected to remove the appeal before it left the district court.
  APPEAL_DELETED = 'APPEAL_DELETED',
}

export const eventTypes = Object.values(EventType)

export enum DefendantEventType {
  SENT_TO_PRISON_ADMIN = 'SENT_TO_PRISON_ADMIN',
  OPENED_BY_PRISON_ADMIN = 'OPENED_BY_PRISON_ADMIN',
  VERDICT_SERVICE_CERTIFICATE_DELIVERED_TO_POLICE = 'VERDICT_SERVICE_CERTIFICATE_DELIVERED_TO_POLICE',
  VERDICT_DELIVERED_TO_NATIONAL_COMMISSIONERS_OFFICE = 'VERDICT_DELIVERED_TO_NATIONAL_COMMISSIONERS_OFFICE',
  INDICTMENT_REVIEWED = 'INDICTMENT_REVIEWED',
  // The public prosecution decided on the court of appeals verdict
  APPEAL_VERDICT_REVIEWED = 'APPEAL_VERDICT_REVIEWED',
  INDICTMENT_DISMISSED = 'INDICTMENT_DISMISSED',
  INDICTMENT_CANCELLED = 'INDICTMENT_CANCELLED',
  CLOSED_WITHOUT_ENFORCEMENT = 'CLOSED_WITHOUT_ENFORCEMENT',
}

export const defendantEventTypes = Object.values(DefendantEventType)

export enum AppealEventType {
  APPEAL_STATEMENT_SENT = 'APPEAL_STATEMENT_SENT',
  // A party's appeal was registered - in court (recorded by the judge at
  // court session confirmation) or directly by the party within the appeal deadline
  APPEALED = 'APPEALED',
  APPEAL_WITHDRAWN = 'APPEAL_WITHDRAWN',
  APPEAL_SUMMONS_ISSUED = 'APPEAL_SUMMONS_ISSUED',
  APPEAL_SUMMONS_CONFIRMED = 'APPEAL_SUMMONS_CONFIRMED',
  APPEAL_SUMMONS_SENT_TO_SERVICE = 'APPEAL_SUMMONS_SENT_TO_SERVICE',
  APPEAL_SUMMONS_SENT_TO_COURT_OF_APPEALS = 'APPEAL_SUMMONS_SENT_TO_COURT_OF_APPEALS',
  // The court of appeals settled who represents a party in the appeal.
  // Confirmed rather than appointed: a civil claimant's lawyer is confirmed
  // the same way but is never formally appointed, and gets no letter.
  ADVOCATE_CONFIRMED = 'ADVOCATE_CONFIRMED',
  // The court of appeals gave a party a deadline to file its statement, or
  // moved the one it had. The date lives on appeal_statement_deadline; the
  // event keeps who did it and when, and tells a first deadline from an
  // extension, which the mails word differently.
  STATEMENT_DEADLINE_SET = 'STATEMENT_DEADLINE_SET',
  STATEMENT_DEADLINE_EXTENDED = 'STATEMENT_DEADLINE_EXTENDED',
  // The court of appeals released the outcome of a verdict appeal, completing
  // it. An act of the court that names no party.
  APPEAL_COMPLETED = 'APPEAL_COMPLETED',
}

export const appealEventTypes = Object.values(AppealEventType)

// Where an APPEALED event came from. Only meaningful for APPEALED events, so it
// is null on the others.
//
// This has to be recorded rather than derived. An in-court appeal is normally
// identified by a decision = APPEAL row, but a party that appealed OUT of court
// has no such row - they appealed precisely because they postponed in court. So
// "no APPEAL row" cannot distinguish an out-of-court appellant from an in-court
// one whose decision was later corrected away, and correction reconciliation
// must not treat the two alike: the first has to be preserved, the second
// discarded.
//
// Set on every APPEALED event - enforced by the
// appeal_event_log_appeal_origin_check constraint, which also requires the other
// event types to leave it null.
export enum AppealOrigin {
  IN_COURT = 'IN_COURT',
  OUT_OF_COURT = 'OUT_OF_COURT',
}

export const appealOrigins = Object.values(AppealOrigin)
