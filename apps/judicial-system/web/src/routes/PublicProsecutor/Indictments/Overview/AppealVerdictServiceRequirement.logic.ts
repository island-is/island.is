import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import type {
  AppealVerdict,
  Defendant,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  AppealCaseState,
  ServiceRequirement,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { getStandingAppealSummonsDefendants } from '../AppealSummons/AppealSummons.logic'

// One Landsréttur verdict row per defendant.
export const getAppealVerdict = (
  defendant: Pick<Defendant, 'appealVerdicts'>,
): AppealVerdict | undefined => defendant.appealVerdicts?.[0]

export const isAppealVerdictDecisionVisible = (
  workingCase: Pick<WorkingCase, 'verdictAppealCase'>,
): boolean =>
  workingCase.verdictAppealCase?.appealState === AppealCaseState.COMPLETED

// Only defendants with a standing verdict appeal take part in the Landsréttur
// verdict, mirroring the parties the backend accepts.
export const getAppealVerdictDefendants = (
  workingCase: Pick<WorkingCase, 'defendants' | 'verdictAppealCase'>,
): Defendant[] => {
  const standingIds = new Set(
    getStandingAppealSummonsDefendants(workingCase).map(
      (standing) => standing.defendantId,
    ),
  )

  return (workingCase.defendants ?? []).filter((defendant) =>
    standingIds.has(defendant.id),
  )
}

// A decision is complete when the verdict is either served or not required, or
// when the defendant was present and has taken a stand on the appeal.
export const isAppealVerdictDecided = (defendant: Defendant): boolean => {
  const appealVerdict = getAppealVerdict(defendant)

  switch (appealVerdict?.serviceRequirement) {
    case ServiceRequirement.REQUIRED:
    case ServiceRequirement.NOT_REQUIRED:
      return true
    case ServiceRequirement.NOT_APPLICABLE:
      return Boolean(appealVerdict.appealDecision)
    default:
      return false
  }
}

export const areAllAppealVerdictsDecided = (defendants: Defendant[]): boolean =>
  defendants.length > 0 && defendants.every(isAppealVerdictDecided)

// Once the police hold the document the row can no longer be changed.
export const isAppealVerdictWithPolice = (defendant: Defendant): boolean =>
  Boolean(getAppealVerdict(defendant)?.externalPoliceDocumentId)

// Defendants whose verdict should be handed to the police: those staff decided
// to serve that the police do not already have.
export const getAppealVerdictDefendantIdsToServe = (
  defendants: Defendant[],
): string[] =>
  defendants
    .filter(
      (defendant) =>
        getAppealVerdict(defendant)?.serviceRequirement ===
          ServiceRequirement.REQUIRED && !isAppealVerdictWithPolice(defendant),
    )
    .map((defendant) => defendant.id)

export const hasAppealVerdictBeenSent = (defendants: Defendant[]): boolean =>
  defendants.some((defendant) => {
    const appealVerdict = getAppealVerdict(defendant)

    return Boolean(
      appealVerdict?.sentToServiceDate ||
        appealVerdict?.externalPoliceDocumentId,
    )
  })

// Replaces the defendant's Landsréttur verdict row with the one the server
// returned, adding it when the defendant had none yet.
export const mergeAppealVerdict = (
  workingCase: WorkingCase,
  appealVerdict: AppealVerdict,
): WorkingCase => ({
  ...workingCase,
  defendants: workingCase.defendants?.map((defendant) =>
    defendant.id === appealVerdict.defendantId
      ? { ...defendant, appealVerdicts: [appealVerdict] }
      : defendant,
  ),
})
