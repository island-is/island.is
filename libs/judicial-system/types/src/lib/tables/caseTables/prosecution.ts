import { CaseTableColumnKey } from '../caseTableColumnTypes'
import { CaseTable, pickColumns } from '../caseTableTypes'

const prosecutionRequestCasesInProgressColumnKeys: CaseTableColumnKey[] = [
  'caseNumber',
  'defendants',
  'caseType',
  'caseSentToCourtDate',
  'requestCaseState',
  'arraignmentDate',
]

export const prosecutionRequestCasesInProgress: CaseTable = {
  title: 'Rannsóknarmál í vinnslu',
  hasMyCasesFilter: true,
  columnKeys: prosecutionRequestCasesInProgressColumnKeys,
  columns: pickColumns(prosecutionRequestCasesInProgressColumnKeys),
}

const prosecutionRequestCasesActiveColumnKeys: CaseTableColumnKey[] = [
  'caseNumber',
  'defendants',
  'caseType',
  'rulingDate',
  'appealCaseState',
  'validFromTo',
]

export const prosecutionRequestCasesActive: CaseTable = {
  title: 'Virk mál',
  hasMyCasesFilter: true,
  columnKeys: prosecutionRequestCasesActiveColumnKeys,
  columns: pickColumns(prosecutionRequestCasesActiveColumnKeys),
}

const prosecutionRequestCasesAppealedColumnKeys: CaseTableColumnKey[] = [
  'caseNumber',
  'defendants',
  'caseType',
  'rulingDate',
  'requestCaseState',
  'appealCaseState',
  'validFromTo',
]

export const prosecutionRequestCasesAppealed: CaseTable = {
  title: 'Mál í kæruferli',
  hasMyCasesFilter: true,
  columnKeys: prosecutionRequestCasesAppealedColumnKeys,
  columns: pickColumns(prosecutionRequestCasesAppealedColumnKeys),
}

const prosecutionRequestCasesCompletedColumnKeys: CaseTableColumnKey[] = [
  'caseNumber',
  'defendants',
  'caseType',
  'rulingDate',
  'requestCaseState',
  'appealCaseState',
  'validFromTo',
]

export const prosecutionRequestCasesCompleted: CaseTable = {
  title: 'Afgreidd rannsóknarmál',
  hasMyCasesFilter: true,
  columnKeys: prosecutionRequestCasesCompletedColumnKeys,
  columns: pickColumns(prosecutionRequestCasesCompletedColumnKeys),
}

// The reviewer needs to tell a fine from a judgment at a glance: the appeal
// window on a fine is the shorter one, so the deadline beside it means
// different things. Same column the reviewed list already carries.
//
// A case come back from the court of appeals is on these two lists beside
// cases that never went there, and the court of appeals' number is what tells
// them apart.
const publicProsecutionIndictmentsInReviewColumnKeys: CaseTableColumnKey[] = [
  'caseNumberAfterVerdictAppeal',
  'defendants',
  'caseType',
  'indictmentAppealDeadline',
  'indictmentRulingDecision',
]

export const publicProsecutionIndictmentsInReview: CaseTable = {
  title: 'Þín mál til yfirlestrar',
  hasMyCasesFilter: false,
  columnKeys: publicProsecutionIndictmentsInReviewColumnKeys,
  columns: pickColumns(publicProsecutionIndictmentsInReviewColumnKeys),
}

const publicProsecutionIndictmentsReviewedColumnKeys: CaseTableColumnKey[] = [
  'caseNumberAfterVerdictAppeal',
  'defendants',
  'caseType',
  'caseSentToCourtDate',
  'indictmentRulingDecision',
]

export const publicProsecutionIndictmentsReviewed: CaseTable = {
  title: 'Yfirlesin mál',
  hasMyCasesFilter: false,
  columnKeys: publicProsecutionIndictmentsReviewedColumnKeys,
  columns: pickColumns(publicProsecutionIndictmentsReviewedColumnKeys),
}

// Verdict appeals only. A fine is appealed by ruling appeal rather than verdict
// appeal, so the where options keep those out even though the office's own
// appealed list carries both.
//
// The columns follow the appeal rather than the district court case: which
// prosecutor argues it, who appealed and when, how far it has come and what is
// next on the court of appeals' agenda. "Mín mál" narrows the list to the
// appeals assigned to the user.
const publicProsecutionIndictmentsAppealedColumnKeys: CaseTableColumnKey[] = [
  'verdictAppealCaseNumber',
  'defendants',
  'appealProsecutor',
  'verdictAppealAppellantTag',
  'verdictAppealDate',
  'verdictAppealProgress',
  'verdictAppealCourtSession',
]

export const publicProsecutionIndictmentsAppealed: CaseTable = {
  title: 'Áfrýjuð mál',
  hasMyCasesFilter: true,
  columnKeys: publicProsecutionIndictmentsAppealedColumnKeys,
  columns: pickColumns(publicProsecutionIndictmentsAppealedColumnKeys),
}

const prosecutionIndictmentsInDraftColumnKeys: CaseTableColumnKey[] = [
  'caseNumber',
  'defendants',
  'caseType',
  'prosecutor',
  'created',
  'indictmentCaseState',
]

export const prosecutionIndictmentsInDraft: CaseTable = {
  title: 'Ákærur í drögum',
  hasMyCasesFilter: true,
  columnKeys: prosecutionIndictmentsInDraftColumnKeys,
  columns: pickColumns(prosecutionIndictmentsInDraftColumnKeys),
}

const prosecutionIndictmentsWaitingForConfirmationColumnKeys: CaseTableColumnKey[] =
  ['caseNumber', 'defendants', 'caseType', 'created', 'prosecutor']

export const prosecutionIndictmentsWaitingForConfirmation: CaseTable = {
  title: 'Ákærur sem bíða staðfestingar',
  hasMyCasesFilter: true,
  columnKeys: prosecutionIndictmentsWaitingForConfirmationColumnKeys,
  columns: pickColumns(prosecutionIndictmentsWaitingForConfirmationColumnKeys),
}

const prosecutionIndictmentsInProgressColumnKeys: CaseTableColumnKey[] = [
  'caseNumber',
  'defendants',
  'caseType',
  'caseSentToCourtDate',
  'prosecutorInitials',
  'indictmentCaseState',
  'indictmentArraignmentDate',
]

export const prosecutionIndictmentsInProgress: CaseTable = {
  title: 'Sakamál í vinnslu',
  hasMyCasesFilter: true,
  columnKeys: prosecutionIndictmentsInProgressColumnKeys,
  columns: pickColumns(prosecutionIndictmentsInProgressColumnKeys),
}

const prosecutionIndictmentsAppealedColumnKeys: CaseTableColumnKey[] = [
  'caseNumber',
  'defendants',
  'caseType',
  'rulingDate',
  'indictmentRulingDecisionWithoutAppealState',
  'appealCaseState',
]

export const prosecutionIndictmentsAppealed: CaseTable = {
  title: 'Sakamál í kæruferli',
  hasMyCasesFilter: true,
  columnKeys: prosecutionIndictmentsAppealedColumnKeys,
  columns: pickColumns(prosecutionIndictmentsAppealedColumnKeys),
}

const prosecutionIndictmentsCompletedColumnKeys: CaseTableColumnKey[] = [
  'caseNumber',
  'defendants',
  'caseType',
  'rulingDate',
  'indictmentRulingDecision',
]

export const prosecutionIndictmentsCompleted: CaseTable = {
  title: 'Afgreidd sakamál',
  hasMyCasesFilter: true,
  columnKeys: prosecutionIndictmentsCompletedColumnKeys,
  columns: pickColumns(prosecutionIndictmentsCompletedColumnKeys),
}
