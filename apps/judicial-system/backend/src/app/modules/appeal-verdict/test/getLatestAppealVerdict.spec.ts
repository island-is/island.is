import { getLatestAppealVerdict } from '../getLatestAppealVerdict'

describe('getLatestAppealVerdict', () => {
  const older = { id: 'older', created: new Date('2026-01-01') }
  const newer = { id: 'newer', created: new Date('2026-06-01') }

  it('returns the newest appeal verdict by created regardless of array order', () => {
    expect(getLatestAppealVerdict([newer, older])).toEqual(newer)
    expect(getLatestAppealVerdict([older, newer])).toEqual(newer)
  })

  it('returns undefined for empty or missing lists', () => {
    expect(getLatestAppealVerdict([])).toBeUndefined()
    expect(getLatestAppealVerdict(undefined)).toBeUndefined()
  })
})
