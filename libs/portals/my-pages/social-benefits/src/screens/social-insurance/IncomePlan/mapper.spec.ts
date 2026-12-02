import { SocialInsuranceIncomePlanStatus } from '@island.is/api/schema'
import { getLatestApplicationState, mapStatus } from './mapper'

describe('mapStatus', () => {
  it('returns no_data when neither TR nor the application system has anything', () => {
    expect(mapStatus(undefined, undefined, undefined)).toBe('no_data')
  })

  describe('application system draft', () => {
    it('lets the user continue a draft when TR has an accepted plan', () => {
      expect(
        mapStatus(SocialInsuranceIncomePlanStatus.ACCEPTED, 'draft', true),
      ).toBe('modify_accepted')
    })

    it('blocks a draft while TR is reviewing a plan', () => {
      expect(
        mapStatus(SocialInsuranceIncomePlanStatus.IN_PROGRESS, 'draft', true),
      ).toBe('in_review')
    })
  })

  // TR never moves income plan applications out of tryggingastofnunSubmitted,
  // so TR's own status and eligibility decide once TR has a plan.
  describe('application system submitted to TR', () => {
    it('allows changes when TR has accepted the plan and says the user is eligible', () => {
      expect(
        mapStatus(
          SocialInsuranceIncomePlanStatus.ACCEPTED,
          'tryggingastofnunSubmitted',
          true,
        ),
      ).toBe('accepted')
    })

    it('blocks changes when TR has accepted the plan but says the user is not eligible', () => {
      expect(
        mapStatus(
          SocialInsuranceIncomePlanStatus.ACCEPTED,
          'tryggingastofnunSubmitted',
          false,
        ),
      ).toBe('accepted_no_changes')
    })

    it('allows changes when TR has cancelled the plan and says the user is eligible', () => {
      expect(
        mapStatus(
          SocialInsuranceIncomePlanStatus.CANCELLED,
          'tryggingastofnunSubmitted',
          true,
        ),
      ).toBe('rejected')
    })

    it('shows in review while TR is reviewing the plan', () => {
      expect(
        mapStatus(
          SocialInsuranceIncomePlanStatus.IN_PROGRESS,
          'tryggingastofnunSubmitted',
          true,
        ),
      ).toBe('in_review')
    })

    it('shows in review when TR has no plan yet', () => {
      expect(mapStatus(undefined, 'tryggingastofnunSubmitted', undefined)).toBe(
        'in_review',
      )
    })

    it('treats tryggingastofnunInReview the same way', () => {
      expect(
        mapStatus(
          SocialInsuranceIncomePlanStatus.ACCEPTED,
          'tryggingastofnunInReview',
          true,
        ),
      ).toBe('accepted')
    })
  })
})

describe('getLatestApplicationState', () => {
  it('returns undefined when there are no applications', () => {
    expect(getLatestApplicationState(undefined)).toBeUndefined()
    expect(getLatestApplicationState([])).toBeUndefined()
  })

  it('picks the most recently modified application, whatever the order', () => {
    const older = {
      state: 'tryggingastofnunSubmitted',
      modified: '2025-12-04T11:15:17.000Z',
    }
    const newer = { state: 'draft', modified: '2026-12-02T10:00:00.000Z' }

    // The API returns applications newest first
    expect(getLatestApplicationState([newer, older])).toBe('draft')
    expect(getLatestApplicationState([older, newer])).toBe('draft')
  })
})
