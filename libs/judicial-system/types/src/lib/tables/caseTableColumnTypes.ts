export interface CaseTableColumn {
  title: string
}
const caseNumber: CaseTableColumn = { title: 'Málsnúmer' }
const defendants: CaseTableColumn = { title: 'Varnaraðili' }
const caseType: CaseTableColumn = { title: 'Tegund' }
const appealCaseType: CaseTableColumn = { title: 'Tegund' }
const appealState: CaseTableColumn = { title: 'Staða' }
const courtOfAppealsHead: CaseTableColumn = { title: 'Dómsformaður' }
const validFromTo: CaseTableColumn = { title: 'Gildistími' }
const rulingDate: CaseTableColumn = { title: 'Máli lokið' }
const requestCaseState: CaseTableColumn = { title: 'Staða' }
const indictmentCaseState: CaseTableColumn = { title: 'Staða' }
const appealCaseState: CaseTableColumn = { title: 'Landsréttur' }
const rulingType: CaseTableColumn = { title: 'Tegund' }
const punishmentType: CaseTableColumn = { title: 'Refsitegund' }
const prisonAdminReceivalDate: CaseTableColumn = { title: 'Móttökudagsetning' }
const prisonAdminState: CaseTableColumn = { title: 'Staða' }
const indictmentAppealDeadline: CaseTableColumn = { title: 'Frestur' }
const subpoenaServiceState: CaseTableColumn = { title: 'Birtingarstaða' }
const indictmentReviewer: CaseTableColumn = { title: 'Saksóknari' }
const sentToPrisonAdminDate: CaseTableColumn = { title: 'Sent til fullnustu' }
const closedWithoutEnforcementDate: CaseTableColumn = {
  title: 'Lokið án fullnustu',
}
const indictmentReviewDecision: CaseTableColumn = {
  title: 'Ákvörðun saksóknara',
}
const caseSentToCourtDate: CaseTableColumn = { title: 'Útgáfudagur' }
const arraignmentDate: CaseTableColumn = { title: 'Fyrirtaka' }
const indictmentArraignmentDate: CaseTableColumn = { title: 'Fyrirtaka' }
const indictmentRulingDecision: CaseTableColumn = { title: 'Niðurstaða' }
// Used on tables with a separate appeal state column to avoid showing the
// appeal state twice
const indictmentRulingDecisionWithoutAppealState: CaseTableColumn = {
  title: 'Niðurstaða',
}
const created: CaseTableColumn = { title: 'Stofnað' }
const prosecutor: CaseTableColumn = { title: 'Ákærandi' }
const prosecutorInitials: CaseTableColumn = { title: 'Ákærandi' }
// The verdict appeal columns read the case's verdict appeal, not its ruling
// appeal, so they cannot share the appealCase-backed columns above even where
// the title is the same.
const verdictAppealCaseNumber: CaseTableColumn = { title: 'Málsnúmer' }
// The number of whichever case-level appeal came last, on a list that holds
// both appealed rulings and appealed verdicts.
const latestAppealCaseNumber: CaseTableColumn = { title: 'Málsnúmer' }
// The case number on a list that holds cases come back from the court of
// appeals beside cases that never went there: the court of appeals' number is
// shown once it has completed the verdict appeal, and not before.
const caseNumberAfterVerdictAppeal: CaseTableColumn = { title: 'Málsnúmer' }
const rulingTypeAfterVerdictAppeal: CaseTableColumn = { title: 'Tegund' }
const subpoenaServiceStateAfterVerdictAppeal: CaseTableColumn = {
  title: 'Birtingarstaða',
}
const indictmentReviewerAfterVerdictAppeal: CaseTableColumn = {
  title: 'Saksóknari',
}
const indictmentAppealDeadlineAfterVerdictAppeal: CaseTableColumn = {
  title: 'Frestur',
}
const districtCourtRulingDate: CaseTableColumn = { title: 'Dómur héraðsdóms' }
const verdictAppealAppellant: CaseTableColumn = { title: 'Áfrýjað af' }
const caseNumberUnderVerdictAppeal: CaseTableColumn = { title: 'Málsnúmer' }
const verdictAppealProgressUnderVerdictAppeal: CaseTableColumn = {
  title: 'Staða',
}
const verdictAppealState: CaseTableColumn = { title: 'Staða' }
const verdictAppealHead: CaseTableColumn = { title: 'Dómsformaður' }
const verdictAppealCompletedDate: CaseTableColumn = { title: 'Máli lokið' }
const verdictAppealResult: CaseTableColumn = { title: 'Niðurstaða' }
// The court of appeals' list of confirmed appeals still to be completed: the
// date the court recorded for the appeal's conclusion, and whether it is
// concluded with a judgment or a ruling.
const verdictAppealRulingDate: CaseTableColumn = { title: 'Dómsuppkvaðning' }
const verdictAppealRulingType: CaseTableColumn = { title: 'Staða' }
// The public prosecution's view of an appealed verdict. Its prosecutors follow
// the appeal from their own side, so who appealed is a tag rather than text and
// the status is how far the appeal has come, not what the court of appeals has
// left to do with it.
const appealProsecutor: CaseTableColumn = { title: 'Saksóknari' }
const verdictAppealAppellantTag: CaseTableColumn = { title: 'Áfrýjað af' }
const verdictAppealDate: CaseTableColumn = { title: 'Áfrýjað' }
const verdictAppealProgress: CaseTableColumn = { title: 'Staða' }
const verdictAppealCourtSession: CaseTableColumn = { title: 'Fyrirtaka' }

export const caseTableColumns = {
  caseNumber,
  defendants,
  caseType,
  appealCaseType,
  appealState,
  courtOfAppealsHead,
  validFromTo,
  rulingDate,
  requestCaseState,
  appealCaseState,
  rulingType,
  punishmentType,
  prisonAdminReceivalDate,
  prisonAdminState,
  indictmentAppealDeadline,
  subpoenaServiceState,
  indictmentReviewer,
  sentToPrisonAdminDate,
  closedWithoutEnforcementDate,
  indictmentReviewDecision,
  caseSentToCourtDate,
  arraignmentDate,
  indictmentCaseState,
  indictmentArraignmentDate,
  indictmentRulingDecision,
  indictmentRulingDecisionWithoutAppealState,
  created,
  prosecutor,
  prosecutorInitials,
  verdictAppealCaseNumber,
  latestAppealCaseNumber,
  caseNumberAfterVerdictAppeal,
  rulingTypeAfterVerdictAppeal,
  subpoenaServiceStateAfterVerdictAppeal,
  indictmentReviewerAfterVerdictAppeal,
  indictmentAppealDeadlineAfterVerdictAppeal,
  caseNumberUnderVerdictAppeal,
  verdictAppealProgressUnderVerdictAppeal,
  districtCourtRulingDate,
  verdictAppealAppellant,
  verdictAppealState,
  verdictAppealHead,
  verdictAppealCompletedDate,
  verdictAppealResult,
  verdictAppealRulingDate,
  verdictAppealRulingType,
  appealProsecutor,
  verdictAppealAppellantTag,
  verdictAppealDate,
  verdictAppealProgress,
  verdictAppealCourtSession,
}

export type CaseTableColumnMap = typeof caseTableColumns
export type CaseTableColumnKey = keyof CaseTableColumnMap
