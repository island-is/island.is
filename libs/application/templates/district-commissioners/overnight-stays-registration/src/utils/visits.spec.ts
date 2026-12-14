import {
  coversNewYearsEve,
  getMonthBoundaryPairs,
  getVisitPeriod,
  getMonthsWithNights,
  getNumberOfNights,
  getVisits,
  setNewYearsEveNight,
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

  describe('the night of 31 December', () => {
    const july = { from: '2026-07-01', to: '2026-07-03' }

    it('extends a stay that ends on 31 December to 1 January', () => {
      const visits = [july, { from: '2026-12-29', to: '2026-12-31' }]
      const result = setNewYearsEveNight(visits, 2026, true)

      expect(result).toEqual([july, { from: '2026-12-29', to: '2027-01-01' }])
      expect(coversNewYearsEve(result, 2026)).toBe(true)
      expect(getNumberOfNights(result)).toBe(5)
    })

    it('adds a one-night stay when no stay ends on 31 December', () => {
      expect(setNewYearsEveNight([july], 2026, true)).toEqual([
        july,
        { from: '2026-12-31', to: '2027-01-01' },
      ])
    })

    it('does nothing when the night is already included', () => {
      const visits = [{ from: '2026-12-31', to: '2027-01-01' }]

      expect(setNewYearsEveNight(visits, 2026, true)).toBe(visits)
    })

    it('undoes either change when the night is removed', () => {
      expect(
        setNewYearsEveNight(
          [july, { from: '2026-12-29', to: '2027-01-01' }],
          2026,
          false,
        ),
      ).toEqual([july, { from: '2026-12-29', to: '2026-12-31' }])
      expect(
        setNewYearsEveNight(
          [july, { from: '2026-12-31', to: '2027-01-01' }],
          2026,
          false,
        ),
      ).toEqual([july])
    })

    it('counts the night of 31 December in December', () => {
      expect(
        getMonthsWithNights([{ from: '2026-12-31', to: '2027-01-01' }]),
      ).toEqual([{ monthIndex: 11, numberOfNights: 1 }])
    })
  })

  it('shows a stay through the night of 31 December to its last night', () => {
    expect(getVisitPeriod({ from: '2026-12-28', to: '2027-01-01' })).toEqual({
      period: '28.12.2026 - 31.12.2026',
      includesNewYearsEve: true,
    })
    expect(getVisitPeriod({ from: '2026-07-01', to: '2026-07-03' })).toEqual({
      period: '01.07.2026 - 03.07.2026',
      includesNewYearsEve: false,
    })
  })
})
