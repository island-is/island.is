export { Feature } from './lib/feature'

export type { AuthUser, Credentials } from './lib/auth'

export {
  Gender,
  DefenderChoice,
  SubpoenaType,
  DefendantPlea,
  ServiceStatus,
  VerdictServiceStatus,
  PunishmentType,
  isSuccessfulServiceStatus,
  isSuccessfulVerdictServiceStatus,
  isFailedServiceStatus,
  isDefenderOfRequestCaseDefendant,
  IndictmentCaseReviewDecision,
  AppealVerdictReviewDecision,
} from './lib/defendant'

export {
  ServiceRequirement,
  VerdictAppealDecision,
  InformationForDefendant,
  informationForDefendantMap,
  districtCourtOnlyInformationForDefendant,
  courtOfAppealsOnlyInformationForDefendant,
  getDistrictCourtInformationForDefendantEntries,
  getCourtOfAppealsInformationForDefendantEntries,
  mapPoliceVerdictDeliveryStatus,
  canDefendantAppealVerdict,
} from './lib/verdict'

export { CourtSessionStringType } from './lib/courtSessionString'
export {
  isSubpoenaInfoChanged,
  isVerdictInfoChanged,
  DocumentDeliveryReceiverType,
  DocumentDeliverySupplementCode,
  DocumentDeliveryMethod,
  getServiceDateFromSupplements,
} from './lib/policeDocument'
export type {
  SubpoenaPoliceDocumentInfo,
  VerdictPoliceDocumentInfo,
} from './lib/policeDocument'

export {
  InstitutionType,
  prosecutorsOfficeTypes,
  isProsecutorsOffice,
} from './lib/institution'
export type { Institution } from './lib/institution'

export {
  UmbrellaNotificationType,
  RequestCaseNotificationType,
  IndictmentCaseNotificationType,
  AppealCaseNotificationType,
  SubpoenaNotificationType,
  TrackedNotificationType,
  InstitutionNotificationType,
  NotificationDispatchType,
  DefendantNotificationType,
  CivilClaimantNotificationType,
  EventNotificationType,
  trackedNotificationTypes,
} from './lib/notification'

export {
  EventType,
  eventTypes,
  DefendantEventType,
  defendantEventTypes,
  AppealEventType,
  appealEventTypes,
  AppealOrigin,
  appealOrigins,
} from './lib/eventLog'

export {
  AppealSummonsAction,
  AppealSummonsAppellantSide,
  canIssueAppealSummons,
  canPerformAppealSummonsAction,
  getAppealSummonsStatus,
} from './lib/appealSummons'
export type {
  AppealSummonsStatus,
  AppealSummonsStatusFields,
} from './lib/appealSummons'

export {
  AppealCaseState,
  AppealCaseRulingDecision,
  AppealCaseTransition,
  AppealCaseType,
  AppealRulingType,
  appealCorrectionLock,
  AppealDecisionPartyRole,
  getStatementDeadline,
  CaseAppealDecision,
  VerdictAppealStatus,
  APPEAL_JUDGE_COUNT,
  MAX_APPEAL_JUDGE_COUNT,
  MAX_COMPLETED_VERDICT_APPEALS,
  getOrderedAppealJudges,
  getAppealJudges,
  getPresidingAppealJudge,
  getAppealJudgeUserIds,
  hasAllAppealJudges,
  isSameAppealBench,
  isVerdictAppealConfirmed,
} from './lib/appealCase'
export type {
  AppealCorrectionLock,
  AppealJudgeFields,
  AppealJudgesFields,
} from './lib/appealCase'
export {
  AppealCourtSessionType,
  appealCourtSessionTypeNames,
  sortAppealCourtSessionsByDate,
} from './lib/appealCourtSession'
export {
  findAppealStatementDeadline,
  findFiledAppealStatementEvent,
  hasFiledAppealStatement,
  isSameAppealStatementParty,
} from './lib/appealStatementDeadline'
export type {
  AppealStatementEvent,
  AppealStatementParty,
} from './lib/appealStatementDeadline'

export {
  getStandingVerdictAppealEvents,
  getVerdictAppellantSide,
  isAcquittedOnVerdictInEffect,
  isAppealVerdictInEffect,
  isStandingVerdictAppellant,
} from './lib/verdictAppellant'
export type {
  VerdictAppealEvent,
  VerdictAppellantSide,
} from './lib/verdictAppellant'

export { DateType, dateTypes } from './lib/dateLog'

export { StringType, stringTypes } from './lib/caseString'

export { MessageSuspensionCategory } from './lib/messageSuspension'

export {
  CaseFileState,
  CaseFileCategory,
  HashAlgorithm,
  partyAppealFileCategories,
  indictmentAdditionalCaseFileCategories,
  verdictAppealDeclarationFileCategories,
  verdictAppealStatementFileCategories,
  verdictAppealFileCategories,
  getAppealFileDeletionLockReason,
  isAppealFileDeletionLocked,
  isRulingOrderWithoutDocument,
  isStoredVerdictAppealRulingPdf,
  PoliceFileTypeCode,
} from './lib/file'
export type { AppealFileDeletionLockReason } from './lib/file'

export { sortCaseFiles } from './lib/sortCaseFiles'
export type { CaseFileOrderFields } from './lib/sortCaseFiles'

export {
  UserRole,
  DefenderSubRole,
  prosecutionRoles,
  isProsecutionUser,
  isProsecutorUser,
  isProsecutorRepresentativeUser,
  getContactInformation,
  publicProsecutionOfficeRoles,
  isPublicProsecutionOfficeUser,
  districtCourtRoles,
  isDistrictCourtUser,
  courtOfAppealsRoles,
  isCourtOfAppealsUser,
  prisonSystemRoles,
  isPrisonSystemUser,
  isPrisonStaffUser,
  defenceRoles,
  isDefenceUser,
  isAdminUser,
  isCoreUser,
  isPrisonAdminUser,
  isPublicProsecutionUser,
  getAdminUserInstitutionScope,
  getAdminUserInstitutionUserRoles,
} from './lib/user'
export type { User, UserDescriptor, InstitutionUser } from './lib/user'

export { DataGroups } from './lib/statistics'

export {
  CaseOrigin,
  CaseType,
  IndictmentSubtype,
  deprecatedIndictmentSubtypes,
  CaseState,
  IndictmentCaseState,
  IndictmentCaseSubtypes,
  type Subtype,
  courtSubtypes,
  RequestCaseState,
  CaseTransition,
  IndictmentCaseTransition,
  RequestCaseTransition,
  CaseLegalProvisions,
  CaseCustodyRestrictions,
  CaseDecision,
  CaseIndictmentRulingDecision,
  RequestSharedWithDefender,
  RequestSharedWhen,
  SessionArrangements,
  indictmentCases,
  restrictionCases,
  investigationCases,
  IndictmentDecision,
  isIndictmentCase,
  isRestrictionCase,
  isInvestigationCase,
  isRequestCase,
  isAcceptingCaseDecision,
  completedRequestCaseStates,
  completedIndictmentCaseStates,
  completedCaseStates,
  isCompletedCase,
  isRulingOrDismissalCase,
  CasePoliceState,
  hasIndictmentCaseBeenSubmittedToCourt,
  getIndictmentCasePoliceState,
  isIndictmentCaseState,
  isRequestCaseState,
  isIndictmentCaseTransition,
  isRequestCaseTransition,
  CourtSessionType,
  courtSessionTypeNames,
} from './lib/case'

export { getIndictmentVerdictAppealDeadlineStatus } from './lib/indictmentCase'
export type { VerdictInfo } from './lib/indictmentCase'

export {
  getMillisecondsFromDays,
  getDefendantServiceDate,
  getIndictmentAppealDeadline,
  getAppealDeadlineDate,
  hasDatePassed,
  hasTimestamp,
  VERDICT_APPEAL_WINDOW_DAYS,
} from './lib/dates'

export type {
  CrimeScene,
  CrimeSceneMap,
  IndictmentSubtypeMap,
} from './lib/case'

export {
  IndictmentCountOffense,
  offenseSubstances,
  isTrafficViolationIndictmentCount,
  getIndictmentCountCompare,
  sortIndictmentCounts,
} from './lib/indictmentCount'
export type { SubstanceMap } from './lib/indictmentCount'

export { Substance } from './lib/substances'

export {
  type Lawyer,
  mapToLawyer,
  type LawyerFull,
  type LawyerRegistry,
  LawyerType,
} from './lib/lawyer'

export { type CourtDocument } from './lib/courtDocument'

export {
  CourtSessionClosedLegalBasis,
  CourtSessionRulingType,
  CourtDocumentType,
  hasGeneratedCourtRecordPdf,
} from './lib/courtSession'

export { type CaseTableColumnKey } from './lib/tables/caseTableColumnTypes'
export { getCaseTableType, caseTables } from './lib/tables/caseTable'
export {
  CaseActionType,
  ContextMenuCaseActionType,
  CaseTableType,
} from './lib/tables/caseTableTypes'
export type { CaseTableGroup } from './lib/tables/caseTableTypes'
export { getCaseTableGroups } from './lib/tables/caseTableGroup'
