import { CaseTableColumnKey } from '../caseTableColumnTypes'
import { CaseTable, pickColumns } from '../caseTableTypes'

const publicProsecutionOfficeIndictmentsNewColumnKeys: CaseTableColumnKey[] = [
  'caseNumber',
  'rulingDate',
  'defendants',
  'rulingType',
  'indictmentAppealDeadline',
]

export const publicProsecutionOfficeIndictmentsNew: CaseTable = {
  title: 'Ný mál',
  hasMyCasesFilter: false,
  columnKeys: publicProsecutionOfficeIndictmentsNewColumnKeys,
  columns: pickColumns(publicProsecutionOfficeIndictmentsNewColumnKeys),
}

const publicProsecutionOfficeIndictmentsInReviewColumnKeys: CaseTableColumnKey[] =
  [
    'caseNumberAfterVerdictAppeal',
    'defendants',
    'rulingTypeAfterVerdictAppeal',
    'subpoenaServiceStateAfterVerdictAppeal',
    'indictmentReviewerAfterVerdictAppeal',
    'indictmentAppealDeadlineAfterVerdictAppeal',
  ]

export const publicProsecutionOfficeIndictmentsInReview: CaseTable = {
  title: 'Mál í yfirlestri',
  hasMyCasesFilter: false,
  columnKeys: publicProsecutionOfficeIndictmentsInReviewColumnKeys,
  columns: pickColumns(publicProsecutionOfficeIndictmentsInReviewColumnKeys),
}

const publicProsecutionOfficeIndictmentsReviewedColumnKeys: CaseTableColumnKey[] =
  [
    'caseNumberAfterVerdictAppeal',
    'defendants',
    'rulingType',
    'subpoenaServiceState',
  ]

export const publicProsecutionOfficeIndictmentsReviewed: CaseTable = {
  title: 'Yfirlesin mál',
  hasMyCasesFilter: false,
  columnKeys: publicProsecutionOfficeIndictmentsReviewedColumnKeys,
  columns: pickColumns(publicProsecutionOfficeIndictmentsReviewedColumnKeys),
}

const publicProsecutionOfficeIndictmentsAppealPeriodExpiredColumnKeys: CaseTableColumnKey[] =
  ['caseNumber', 'defendants', 'rulingType']

export const publicProsecutionOfficeIndictmentsAppealPeriodExpired: CaseTable =
  {
    title: 'Frestur liðinn',
    hasMyCasesFilter: false,
    columnKeys: publicProsecutionOfficeIndictmentsAppealPeriodExpiredColumnKeys,
    columns: pickColumns(
      publicProsecutionOfficeIndictmentsAppealPeriodExpiredColumnKeys,
    ),
  }

const publicProsecutionOfficeIndictmentsSentToPrisonAdminColumnKeys: CaseTableColumnKey[] =
  ['caseNumber', 'defendants', 'rulingType', 'sentToPrisonAdminDate']

export const publicProsecutionOfficeIndictmentsSentToPrisonAdmin: CaseTable = {
  title: 'Mál í fullnustu',
  hasMyCasesFilter: false,
  columnKeys: publicProsecutionOfficeIndictmentsSentToPrisonAdminColumnKeys,
  columns: pickColumns(
    publicProsecutionOfficeIndictmentsSentToPrisonAdminColumnKeys,
  ),
}

const publicProsecutionOfficeIndictmentsAppealedColumnKeys: CaseTableColumnKey[] =
  [
    'caseNumberUnderVerdictAppeal',
    'defendants',
    'rulingType',
    'verdictAppealProgressUnderVerdictAppeal',
    'indictmentReviewDecision',
    'subpoenaServiceState',
  ]

export const publicProsecutionOfficeIndictmentsAppealed: CaseTable = {
  title: 'Áfrýjuð mál',
  hasMyCasesFilter: false,
  columnKeys: publicProsecutionOfficeIndictmentsAppealedColumnKeys,
  columns: pickColumns(publicProsecutionOfficeIndictmentsAppealedColumnKeys),
}

const publicProsecutionAcquittedIndictmentsColumnKeys: CaseTableColumnKey[] = [
  'caseNumber',
  'defendants',
  'indictmentReviewer',
  'indictmentReviewDecision',
]

export const publicProsecutionOfficeIndictmentsAcquitted: CaseTable = {
  title: 'Sýknudómar',
  hasMyCasesFilter: false,
  columnKeys: publicProsecutionAcquittedIndictmentsColumnKeys,
  columns: pickColumns(publicProsecutionAcquittedIndictmentsColumnKeys),
}

const publicProsecutionOfficeIndictmentsRequestedAppealColumnKeys: CaseTableColumnKey[] =
  [
    'caseNumberAfterVerdictAppeal',
    'defendants',
    'indictmentReviewer',
    'indictmentReviewDecision',
  ]

export const publicProsecutionOfficeIndictmentsRequestedAppeal: CaseTable = {
  title: 'Áfrýjunarleyfi',
  hasMyCasesFilter: false,
  columnKeys: publicProsecutionOfficeIndictmentsRequestedAppealColumnKeys,
  columns: pickColumns(
    publicProsecutionOfficeIndictmentsRequestedAppealColumnKeys,
  ),
}

const publicProsecutionOfficeIndictmentsClosedWithoutEnforcementColumnKeys: CaseTableColumnKey[] =
  ['caseNumber', 'defendants', 'rulingType', 'closedWithoutEnforcementDate']

export const publicProsecutionOfficeIndictmentsClosedWithoutEnforcement: CaseTable =
  {
    title: 'Lokið án fullnustu',
    hasMyCasesFilter: false,
    columnKeys:
      publicProsecutionOfficeIndictmentsClosedWithoutEnforcementColumnKeys,
    columns: pickColumns(
      publicProsecutionOfficeIndictmentsClosedWithoutEnforcementColumnKeys,
    ),
  }
