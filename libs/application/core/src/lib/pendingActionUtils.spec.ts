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
    const live = (...args: Parameters<typeof getReviewStatePendingAction>) => {
      const { expiredContent: _, ...action } = getReviewStatePendingAction(
        ...args,
      )
      return action
    }

    it('asks a pending reviewer to review', () => {
      expect(live(reviewerA, reviewers, true)).toEqual({
        title: corePendingActionMessages.waitingForReviewTitle,
        content: corePendingActionMessages.youNeedToReviewDescription,
        displayStatus: 'warning',
      })
    })

    it('lists the pending reviewers', () => {
      expect(live(applicant, reviewers, true)).toEqual({
        title: corePendingActionMessages.waitingForReviewTitle,
        content: {
          ...corePendingActionMessages.whoNeedsToReviewDescription,
          values: { value: `Reviewer A, ${reviewerB}` },
        },
        displayStatus: 'info',
      })
    })

    it('waits for review when the list is hidden', () => {
      expect(live(applicant, reviewers, false)).toEqual({
        title: corePendingActionMessages.waitingForReviewTitle,
        content: corePendingActionMessages.waitingForReviewDescription,
        displayStatus: 'info',
      })
    })

    it('uses custom messages', () => {
      expect(live(reviewerA, reviewers, true, customMessages)).toEqual({
        title: 'Custom title',
        content: 'Custom you',
        displayStatus: 'warning',
      })
    })
  })

  describe('expired content', () => {
    const expiredContent = (
      ...args: Parameters<typeof getReviewStatePendingAction>
    ) => getReviewStatePendingAction(...args).expiredContent

    it('tells a pending reviewer they had not approved', () => {
      expect(expiredContent(reviewerA, reviewers, false)).toEqual(
        corePendingActionMessages.youHadNotApprovedDescription,
      )
    })

    it('lists who had not approved when the list is shown', () => {
      expect(expiredContent(applicant, reviewers, true)).toEqual({
        ...corePendingActionMessages.whoHadNotApprovedDescription,
        values: { value: `Reviewer A, ${reviewerB}` },
      })
    })

    it('is empty when the list is hidden', () => {
      expect(expiredContent(applicant, reviewers, false)).toBeUndefined()
    })

    it('is empty when nobody is pending', () => {
      expect(
        expiredContent(
          applicant,
          reviewers.map((x) => ({ ...x, hasApproved: true })),
          true,
        ),
      ).toBeUndefined()
    })

    it('ignores custom messages', () => {
      expect(
        expiredContent(applicant, reviewers, true, customMessages),
      ).toEqual({
        ...corePendingActionMessages.whoHadNotApprovedDescription,
        values: { value: `Reviewer A, ${reviewerB}` },
      })
    })
  })
})
