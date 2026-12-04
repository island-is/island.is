import {
  ApplicationStatus,
  PendingAction,
  StaticText,
} from '@island.is/application/types'
import { corePendingActionMessages } from './messages'

const unfinishedStatuses: string[] = [
  ApplicationStatus.DRAFT,
  ApplicationStatus.IN_PROGRESS,
  ApplicationStatus.NOT_STARTED,
]

export const isExpired = ({
  pruned,
  status,
}: {
  pruned?: boolean | null
  status: string
}) => !!pruned && unfinishedStatuses.includes(status)

const getPendingReviewersText = (
  reviewers: { nationalId: string; name?: string; hasApproved: boolean }[],
  whoNeedsToReviewDescription?: StaticText,
) => {
  const pendingReviewers = reviewers.filter((x) => !x.hasApproved)
  if (pendingReviewers.length === 0) return null

  const names = pendingReviewers
    .map((x) => (x.name ? x.name : x.nationalId))
    .join(', ')

  if (typeof whoNeedsToReviewDescription === 'string') {
    return whoNeedsToReviewDescription
  }

  return {
    ...(whoNeedsToReviewDescription ??
      corePendingActionMessages.whoNeedsToReviewDescription),
    values: { value: names },
  }
}

const isCurrentUserReviewPending = (
  currentUserNationalId: string,
  reviewers: { nationalId: string; name?: string; hasApproved: boolean }[],
) => {
  const currentReviewer = reviewers.find(
    (x) => x.nationalId === currentUserNationalId,
  )
  return currentReviewer?.hasApproved === false
}

const getExpiredReviewContent = (
  currentUserNationalId: string,
  reviewers: { nationalId: string; name?: string; hasApproved: boolean }[],
  shouldShowReviewerList: boolean,
): StaticText | undefined => {
  if (isCurrentUserReviewPending(currentUserNationalId, reviewers)) {
    return corePendingActionMessages.youHadNotApprovedDescription
  }

  if (shouldShowReviewerList) {
    return (
      getPendingReviewersText(
        reviewers,
        corePendingActionMessages.whoHadNotApprovedDescription,
      ) ?? undefined
    )
  }

  return undefined
}

/**
 *
 * @param currentUserNationalId - nationalId of the currently logged-in user
 * @param reviewers - array of all reviewers for this state, if the reviewer has approved reviewer.hasApproved must be TRUE
 * @param shouldShowReviewerList - whether to display a list of reviewers who have not yet approved
 * @param customMessages - optional custom messages to override default pending action messages:
 *   - waitingForReviewTitle: title for the pending review message
 *   - youNeedToReviewDescription: text shown if the current user needs to review
 *   - whoNeedsToReviewDescription: text for the list of pending reviewers;
 *       if provided as a string instead of a text object, the list of reviewer names will not be appended
 *   - waitingForReviewDescription: default text shown if no one needs to review or reviewer list is hidden
 * @returns a message telling the user to review if they need to, otherwise a list of reviewers yet to review.
 *   Its expiredContent, shown once the application has expired, ignores customMessages.
 */
export const getReviewStatePendingAction = (
  currentUserNationalId: string,
  reviewers: { nationalId: string; name?: string; hasApproved: boolean }[],
  shouldShowReviewerList: boolean,
  customMessages?: {
    waitingForReviewTitle?: StaticText
    youNeedToReviewDescription?: StaticText
    whoNeedsToReviewDescription?: StaticText
    waitingForReviewDescription?: StaticText
  },
): PendingAction => {
  const expiredContent = getExpiredReviewContent(
    currentUserNationalId,
    reviewers,
    shouldShowReviewerList,
  )

  // If the current user needs to review, return "you need to review" message
  if (isCurrentUserReviewPending(currentUserNationalId, reviewers)) {
    return {
      title:
        customMessages?.waitingForReviewTitle ??
        corePendingActionMessages.waitingForReviewTitle,
      content:
        customMessages?.youNeedToReviewDescription ??
        corePendingActionMessages.youNeedToReviewDescription,
      displayStatus: 'warning',
      expiredContent,
    }
  }

  // If shouldShowReviewerList is true and the current user does not have a pending review,
  // and there are reviewers who have not yet approved, return a message listing those reviewers
  if (shouldShowReviewerList) {
    const pendingReviewersContent = getPendingReviewersText(
      reviewers,
      customMessages?.whoNeedsToReviewDescription,
    )
    if (pendingReviewersContent) {
      return {
        title:
          customMessages?.waitingForReviewTitle ??
          corePendingActionMessages.waitingForReviewTitle,
        content: pendingReviewersContent,
        displayStatus: 'info',
        expiredContent,
      }
    }
  }

  // Default "Waiting for review" message
  return {
    title:
      customMessages?.waitingForReviewTitle ??
      corePendingActionMessages.waitingForReviewTitle,
    content:
      customMessages?.waitingForReviewDescription ??
      corePendingActionMessages.waitingForReviewDescription,
    displayStatus: 'info',
    expiredContent,
  }
}
