export enum Gender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  OTHER = 'OTHER',
}

export enum DefenderChoice {
  WAIVE = 'WAIVE', // Waive right to counsel
  CHOOSE = 'CHOOSE', // Choose defender
  DELAY = 'DELAY', // Delay choice
  DELEGATE = 'DELEGATE', // Delegate choice to judge
}

export enum SubpoenaType {
  ABSENCE = 'ABSENCE',
  ARREST = 'ARREST',
}

export enum DefendantPlea {
  GUILTY = 'GUILTY',
  NOT_GUILTY = 'NOT_GUILTY',
  NO_PLEA = 'NO_PLEA',
}

export enum ServiceStatus {
  ELECTRONICALLY = 'ELECTRONICALLY', // Via digital mailbox on island.is
  DEFENDER = 'DEFENDER', // Via a person's defender
  IN_PERSON = 'IN_PERSON',
  FAILED = 'FAILED',
  EXPIRED = 'EXPIRED', // If a subpoena expires
}

export enum VerdictServiceStatus {
  ELECTRONICALLY = ServiceStatus.ELECTRONICALLY,
  DEFENDER = ServiceStatus.DEFENDER,
  IN_PERSON = ServiceStatus.IN_PERSON,
  FAILED = ServiceStatus.FAILED,
  LEGAL_PAPER = 'LEGAL_PAPER',
  NOT_APPLICABLE = 'NOT_APPLICABLE', // ONLY used for old verdicts prior to delivering verdicts automatically to the police
}

export enum IndictmentCaseReviewDecision {
  APPEAL = 'APPEAL',
  ACCEPT = 'ACCEPT',
}

// The public prosecution's decision on a court of appeals verdict: to let it
// stand, or to ask the supreme court for leave to appeal it. The counterpart
// of IndictmentCaseReviewDecision one instance up - a separate type because
// the choice is a different one, a verdict of the court of appeals cannot be
// appealed without leave.
export enum AppealVerdictReviewDecision {
  REQUEST_LEAVE_TO_APPEAL = 'REQUEST_LEAVE_TO_APPEAL',
  ACCEPT = 'ACCEPT',
}

export enum PunishmentType {
  IMPRISONMENT = 'IMPRISONMENT',
  PROBATION = 'PROBATION',
  FINE = 'FINE',
  INDICTMENT_RULING_DECISION_FINE = 'INDICTMENT_RULING_DECISION_FINE',
  SIGNED_FINE_INVITATION = 'SIGNED_FINE_INVITATION',
  OTHER = 'OTHER',
}

export const successfulServiceStatus: string[] = [
  ServiceStatus.ELECTRONICALLY,
  ServiceStatus.DEFENDER,
  ServiceStatus.IN_PERSON,
]

const successfulVerdictServiceStatus = [
  ...successfulServiceStatus,
  VerdictServiceStatus.LEGAL_PAPER,
]

export const isSuccessfulServiceStatus = (
  status?: ServiceStatus | null,
): boolean => {
  return Boolean(status && successfulServiceStatus.includes(status))
}

export const isSuccessfulVerdictServiceStatus = (
  status?: VerdictServiceStatus | null,
): boolean => {
  return Boolean(status && successfulVerdictServiceStatus.includes(status))
}

export const isFailedServiceStatus = (status?: ServiceStatus): boolean => {
  return Boolean(status && status === ServiceStatus.FAILED)
}

// Request cases have no defender confirmation: the defender registered on a
// defendant is that defendant's defender. The defence of a request case acts
// collectively, so this is asked of the case's defendants as a whole. A
// victim's lawyer also reaches the case as a defence user, without being one
// of its defenders.
export const isDefenderOfRequestCaseDefendant = (
  nationalId: string | null | undefined,
  defendants: { defenderNationalId?: string | null }[] | null | undefined,
): boolean =>
  Boolean(
    nationalId &&
      defendants?.some(
        (defendant) => defendant.defenderNationalId === nationalId,
      ),
  )
