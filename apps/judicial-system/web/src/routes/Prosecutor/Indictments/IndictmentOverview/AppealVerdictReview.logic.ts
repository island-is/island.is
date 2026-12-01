import { formatDate } from '@island.is/judicial-system/formatters'
import { getIndictmentAppealDeadline } from '@island.is/judicial-system/types'
import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import type { VerdictTimelineItem } from '@island.is/judicial-system-web/src/components/Cards/VerdictTimelineCard/VerdictTimelineBody'
import type {
  Defendant,
  User,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  AppealCaseState,
  AppealVerdictReviewDecision,
} from '@island.is/judicial-system-web/src/graphql/schema'

export type AppealVerdictReviewDecisions = Record<
  string,
  AppealVerdictReviewDecision | null | undefined
>

/**
 * Whether this user is the one to decide on the court of appeals verdict: the
 * prosecutor who argued the appeal, from the moment the court completes the
 * verdict appeal, which is when it releases the outcome. The backend refuses
 * the decision from anyone else; this keeps the page from offering it.
 */
export const isAppealVerdictReviewer = (
  workingCase: Pick<WorkingCase, 'appealProsecutor' | 'verdictAppealCase'>,
  user: Pick<User, 'id'> | undefined,
): boolean =>
  Boolean(
    user?.id &&
      workingCase.appealProsecutor?.id === user.id &&
      workingCase.verdictAppealCase?.appealState === AppealCaseState.COMPLETED,
  )

// Defendants whose indictment was cancelled or dismissed (completed for some)
// received no verdict, so there is nothing to decide on for them.
export const getDefendantsRequiringAppealVerdictReview = (
  defendants: Defendant[] | null | undefined,
): Defendant[] =>
  (defendants ?? []).filter(
    (defendant) => !defendant.indictmentCancelledOrDismissedState,
  )

export const getAppealVerdictReviewDecisions = (
  defendants: Defendant[],
): AppealVerdictReviewDecisions =>
  Object.fromEntries(
    defendants.map((defendant) => [
      defendant.id,
      defendant.appealVerdictReviewDecision,
    ]),
  )

// The defendants whose decision differs from the one the page loaded with.
// Confirming saves these and no others: a decision that did not change is not
// an act of review.
export const getChangedAppealVerdictReviewDecisions = (
  defendants: Defendant[],
  originalDecisions: AppealVerdictReviewDecisions,
): Defendant[] =>
  defendants.filter(
    (defendant) =>
      defendant.appealVerdictReviewDecision !== undefined &&
      defendant.appealVerdictReviewDecision !== null &&
      defendant.appealVerdictReviewDecision !==
        originalDecisions[defendant.id],
  )

export const isAppealVerdictReviewMissing = (defendants: Defendant[]) =>
  defendants.some((defendant) => !defendant.appealVerdictReviewDecision)

// Every defendant had a decision when the page loaded, so confirming changes a
// review that was already finished.
export const wasAppealVerdictReviewed = (
  defendants: Defendant[],
  originalDecisions: AppealVerdictReviewDecisions,
) =>
  defendants.length > 0 &&
  defendants.every((defendant) => Boolean(originalDecisions[defendant.id]))

// The decision in the words of the radio the prosecutor picked, which is also
// how the confirmation spells it out.
export const getAppealVerdictReviewDecisionLabel = (
  decision: AppealVerdictReviewDecision,
): string =>
  decision === AppealVerdictReviewDecision.REQUEST_LEAVE_TO_APPEAL
    ? 'Áfrýjunarleyfi til Hæstaréttar'
    : 'Una dómi Landsréttar'

/**
 * What the card says about the court of appeals verdict.
 *
 * The prosecution's deadline is taken to run like the one on a district court
 * verdict, from the day the court of appeals concluded the appeal. That is an
 * assumption carried over from the district court round rather than a rule
 * this code has been given. The verdict's service and the defendant's stance
 * join the list once they are recorded.
 */
export const getAppealVerdictReviewItems = (
  verdictAppealCase: WorkingCase['verdictAppealCase'],
): VerdictTimelineItem[] => {
  if (!verdictAppealCase?.appealRulingDate) {
    return []
  }

  const { deadlineDate } = getIndictmentAppealDeadline({
    baseDate: new Date(verdictAppealCase.appealRulingDate),
  })

  return [
    {
      text: `Áfrýjunarfrestur ákæruvalds: ${formatDate(deadlineDate)}`,
    },
  ]
}
