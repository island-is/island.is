import { getNumberOfNights, getVisits } from './visits'

describe('visits', () => {
  it('does not count the checkout day of each visit as a night', () => {
    expect(
      getNumberOfNights([
        { from: '2026-08-01', to: '2026-08-02' },
        { from: '2026-08-10', to: '2026-08-12' },
      ]),
    ).toBe(3)
  })

  it('keeps the empty night between two visits on consecutive days', () => {
    // Guest A checks out on the 3rd and guest B arrives on the 4th, so the
    // night of the 3rd was not used.
    expect(
      getNumberOfNights([
        { from: '2026-07-01', to: '2026-07-03' },
        { from: '2026-07-04', to: '2026-07-06' },
      ]),
    ).toBe(4)
    // A checkout and a check-in on the same day leave no empty night.
    expect(
      getNumberOfNights([
        { from: '2026-07-01', to: '2026-07-03' },
        { from: '2026-07-03', to: '2026-07-06' },
      ]),
    ).toBe(5)
  })

  it('reads only well-formed visits, oldest first', () => {
    expect(
      getVisits({
        visits: [
          { from: '2026-07-10', to: '2026-07-12' },
          { from: '2026-07-05', to: '2026-07-05' },
          { from: '2026-07-01', to: '2026-07-03' },
          '2026-07-20',
        ],
      }),
    ).toEqual([
      { from: '2026-07-01', to: '2026-07-03' },
      { from: '2026-07-10', to: '2026-07-12' },
    ])
    expect(getVisits({ visits: 'nope' })).toEqual([])
  })
})
