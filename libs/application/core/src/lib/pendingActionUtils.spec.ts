import { ApplicationStatus } from '@island.is/application/types'
import { corePendingActionMessages } from './messages'
import { getReviewStatePendingAction, isExpired } from './pendingActionUtils'

const applicant = '1111111111'
const reviewerA = '2222222222'
const reviewerB = '3333333333'

const reviewers = [
  { nationalId: reviewerA, name: 'Reviewer A', hasApproved: false },
  { nationalId: reviewerB, hasApproved: false },
]

const customMessages = {
  waitingForReviewTitle: 'Custom title',
  youNeedToReviewDescription: 'Custom you',
  whoNeedsToReviewDescription: 'Custom who',
  waitingForReviewDescription: 'Custom waiting',
}

describe('isExpired', () => {
  it.each([
    [ApplicationStatus.DRAFT, true],
    [ApplicationStatus.IN_PROGRESS, true],
    [ApplicationStatus.NOT_STARTED, true],
    [ApplicationStatus.COMPLETED, false],
    [ApplicationStatus.APPROVED, false],
    [ApplicationStatus.REJECTED, false],
  ])('is %s expired when pruned: %s', (status, expected) => {
    expect(isExpired({ pruned: true, status })).toBe(expected)
  })

  it('is false when not pruned', () => {
    expect(isExpired({ pruned: false, status: ApplicationStatus.DRAFT })).toBe(
      false,
    )
    expect(isExpired({ status: ApplicationStatus.IN_PROGRESS })).toBe(false)
  })
})

describe('getReviewStatePendingAction', () => {
  describe('live', () => {
    it('asks a pending reviewer to review', () => {
      expect(getReviewStatePendingAction(reviewerA, reviewers, true)).toEqual({
        title: corePendingActionMessages.waitingForReviewTitle,
        content: corePendingActionMessages.youNeedToReviewDescription,
        displayStatus: 'warning',
      })
    })

    it('lists the pending reviewers', () => {
      expect(getReviewStatePendingAction(applicant, reviewers, true)).toEqual({
        title: corePendingActionMessages.waitingForReviewTitle,
        content: {
          ...corePendingActionMessages.whoNeedsToReviewDescription,
          values: { value: `Reviewer A, ${reviewerB}` },
        },
        displayStatus: 'info',
      })
    })

    it('waits for review when the list is hidden', () => {
      expect(getReviewStatePendingAction(applicant, reviewers, false)).toEqual({
        title: corePendingActionMessages.waitingForReviewTitle,
        content: corePendingActionMessages.waitingForReviewDescription,
        displayStatus: 'info',
      })
    })

    it('uses custom messages', () => {
      expect(
        getReviewStatePendingAction(reviewerA, reviewers, true, customMessages),
      ).toEqual({
        title: 'Custom title',
        content: 'Custom you',
        displayStatus: 'warning',
      })
    })
  })

  describe('expired', () => {
    const expired = {
      title: corePendingActionMessages.applicationExpiredTitle,
      displayStatus: 'info',
      showWhenExpired: true,
    }

    it('tells a pending reviewer they had not approved', () => {
      expect(
        getReviewStatePendingAction(
          reviewerA,
          reviewers,
          false,
          undefined,
          true,
        ),
      ).toEqual({
        ...expired,
        content: corePendingActionMessages.youHadNotApprovedDescription,
      })
    })

    it('lists who had not approved when the list is shown', () => {
      expect(
        getReviewStatePendingAction(
          applicant,
          reviewers,
          true,
          undefined,
          true,
        ),
      ).toEqual({
        ...expired,
        content: {
          ...corePendingActionMessages.whoHadNotApprovedDescription,
          values: { value: `Reviewer A, ${reviewerB}` },
        },
      })
    })

    it('has no content when the list is hidden', () => {
      expect(
        getReviewStatePendingAction(
          applicant,
          reviewers,
          false,
          undefined,
          true,
        ),
      ).toEqual(expired)
    })

    it('has no content when nobody is pending', () => {
      expect(
        getReviewStatePendingAction(
          applicant,
          reviewers.map((x) => ({ ...x, hasApproved: true })),
          true,
          undefined,
          true,
        ),
      ).toEqual(expired)
    })

    it('ignores custom messages', () => {
      expect(
        getReviewStatePendingAction(
          applicant,
          reviewers,
          true,
          customMessages,
          true,
        ),
      ).toEqual({
        ...expired,
        content: {
          ...corePendingActionMessages.whoHadNotApprovedDescription,
          values: { value: `Reviewer A, ${reviewerB}` },
        },
      })
    })
  })
})
