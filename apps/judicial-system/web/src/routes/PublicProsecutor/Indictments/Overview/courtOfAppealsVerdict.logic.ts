import { getIndictmentAppealDeadline } from '@island.is/judicial-system/types'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import type { Defendant } from '@island.is/judicial-system-web/src/graphql/schema'
import { AppealCaseState } from '@island.is/judicial-system-web/src/graphql/schema'
import { getStandingAppealSummonsDefendants } from '@island.is/judicial-system-web/src/routes/PublicProsecutor/Indictments/AppealSummons/AppealSummons.logic'

/**
 * Whether the Court of Appeals has ruled on the verdict appeal and released
 * its ruling to the parties.
 */
export const isCourtOfAppealsVerdictReleased = (
  workingCase: Pick<WorkingCase, 'verdictAppealCase'>,
): boolean =>
  workingCase.verdictAppealCase?.appealState === AppealCaseState.COMPLETED

/**
 * The defendants the Court of Appeals' verdict is about: those with a standing
 * verdict appeal, by either side.
 */
export const getCourtOfAppealsVerdictDefendants = (
  workingCase: Pick<WorkingCase, 'defendants' | 'verdictAppealCase'>,
): Defendant[] => {
  const appellantIds = new Set(
    getStandingAppealSummonsDefendants(workingCase).map(
      (appellant) => appellant.defendantId,
    ),
  )

  return (workingCase.defendants ?? []).filter((defendant) =>
    appellantIds.has(defendant.id),
  )
}

/**
 * The last day the prosecution can appeal the Court of Appeals' verdict to the
 * Supreme Court, counted from the day the verdict was handed down.
 */
export const getProsecutionSupremeCourtAppealDeadline = (
  appealRulingDate: string | null | undefined,
): Date | undefined =>
  appealRulingDate
    ? getIndictmentAppealDeadline({ baseDate: new Date(appealRulingDate) })
        .deadlineDate
    : undefined
