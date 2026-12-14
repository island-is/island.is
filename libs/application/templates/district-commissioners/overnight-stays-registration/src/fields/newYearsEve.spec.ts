import { getVisitsForNewYearsEve } from './newYearsEve'

describe('getVisitsForNewYearsEve', () => {
  const july = { from: '2026-07-01', to: '2026-07-03' }

  it('finishes a picked stay start on 1 January', () => {
    expect(
      getVisitsForNewYearsEve({
        visits: [july],
        year: 2026,
        included: true,
        pendingStart: '2026-12-28',
      }),
    ).toEqual([july, { from: '2026-12-28', to: '2027-01-01' }])
  })

  it('merges the finished stay with a stay it overlaps', () => {
    expect(
      getVisitsForNewYearsEve({
        visits: [{ from: '2026-12-29', to: '2026-12-31' }],
        year: 2026,
        included: true,
        pendingStart: '2026-12-28',
      }),
    ).toEqual([{ from: '2026-12-28', to: '2027-01-01' }])
  })

  it('extends or adds the night when no stay start is picked', () => {
    expect(
      getVisitsForNewYearsEve({
        visits: [{ from: '2026-12-29', to: '2026-12-31' }],
        year: 2026,
        included: true,
        pendingStart: null,
      }),
    ).toEqual([{ from: '2026-12-29', to: '2027-01-01' }])
  })

  it('removes the night when the box is unticked', () => {
    expect(
      getVisitsForNewYearsEve({
        visits: [{ from: '2026-12-28', to: '2027-01-01' }],
        year: 2026,
        included: false,
        pendingStart: '2026-07-01',
      }),
    ).toEqual([{ from: '2026-12-28', to: '2026-12-31' }])
  })
})
