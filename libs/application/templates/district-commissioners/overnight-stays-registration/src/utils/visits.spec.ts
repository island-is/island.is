import {
  getMonthBoundaryPairs,
  getMonthsWithNights,
  getNumberOfNights,
  getVisits,
} from './visits'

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

  it('lists only the months that have nights, in calendar order', () => {
    expect(
      getMonthsWithNights([
        { from: '2026-08-30', to: '2026-09-02' },
        { from: '2026-03-10', to: '2026-03-12' },
      ]),
    ).toEqual([
      { monthIndex: 2, numberOfNights: 2 },
      { monthIndex: 7, numberOfNights: 2 },
      { monthIndex: 8, numberOfNights: 1 },
    ])
    expect(getMonthsWithNights([])).toEqual([])
  })

  it('finds each pair of months a visit spans once', () => {
    expect(
      getMonthBoundaryPairs([
        { from: '2026-07-30', to: '2026-08-02' },
        { from: '2026-07-31', to: '2026-08-03' },
        { from: '2026-09-29', to: '2026-10-02' },
      ]),
    ).toEqual([
      [6, 7],
      [8, 9],
    ])
  })

  it('does not count a checkout on the 1st as crossing into that month', () => {
    expect(
      getMonthBoundaryPairs([{ from: '2026-07-30', to: '2026-08-01' }]),
    ).toEqual([])
    expect(getMonthBoundaryPairs([])).toEqual([])
  })

  it('spans every month of a long visit', () => {
    expect(
      getMonthBoundaryPairs([{ from: '2026-05-30', to: '2026-08-02' }]),
    ).toEqual([
      [4, 5],
      [5, 6],
      [6, 7],
    ])
  })
})
