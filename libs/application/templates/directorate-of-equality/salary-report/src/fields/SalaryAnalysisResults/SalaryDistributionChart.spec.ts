import type {
  PayDispersionDto,
  SalaryChartPointDto,
  WageGapDecompositionDto,
  WageGapEmployeeDto,
} from '@island.is/clients/directorate-of-equality'
import { scoreAxisMax, v5Points } from './SalaryDistributionChart'

/**
 * Calculation v5: chartPoints supply every point, kynsegin included, while
 * decomposition.employees (men and women only, empty when the binding gap is
 * blocked) and the view's payDispersion only mark and describe them.
 */

const point = (
  ordinal: number,
  gender: SalaryChartPointDto['gender'],
): SalaryChartPointDto => ({
  ordinal,
  gender,
  score: 100 * ordinal,
  hourlyWage: 5000,
})

const bindingRow = (
  ordinal: number,
  overrides: Partial<WageGapEmployeeDto> = {},
): WageGapEmployeeDto => ({
  ordinal,
  gender: 'FEMALE',
  score: 100 * ordinal,
  hourlyWage: 5000,
  expectedHourlyWage: 5500,
  deviationPercent: -9,
  residualLog: -0.1,
  contributionLog: 0,
  payStatus: 'ON_LINE',
  widensGap: false,
  inMinimumSet: false,
  ...overrides,
})

const decomposition = (
  overrides: Partial<WageGapDecompositionDto>,
): WageGapDecompositionDto =>
  ({
    oskyrtAvailable: true,
    oskyrtWithinBenchmark: true,
    employees: [],
    ...overrides,
  } as WageGapDecompositionDto)

const dispersion = (
  rows: Array<{ ordinal: number; expected: number }>,
  overrides: Partial<PayDispersionDto> = {},
): PayDispersionDto =>
  ({
    available: true,
    population: 'ALL_EMPLOYEES',
    employees: rows.map(({ ordinal, expected }) => ({
      employeeOrdinal: ordinal,
      gender: 'NEUTRAL',
      score: 100 * ordinal,
      regularHourlyWage: 5000,
      expectedHourlyWage: expected,
      deviationPercent: -20,
      payStatus: 'UNDERPAID',
      studentizedResidual: -2.5,
    })),
    ...overrides,
  } as PayDispersionDto)

const build = (
  chartPoints: SalaryChartPointDto[],
  d: WageGapDecompositionDto,
  p: PayDispersionDto | null,
) =>
  v5Points(
    chartPoints,
    d,
    p,
    p?.available && p.population === 'ALL_EMPLOYEES'
      ? new Set(p.employees.map((row) => row.employeeOrdinal))
      : null,
  )

describe('v5Points', () => {
  it('keeps every chart point, kynsegin included, with its raw gender', () => {
    const points = build(
      [point(1, 'MALE'), point(2, 'FEMALE'), point(3, 'NEUTRAL')],
      decomposition({}),
      null,
    )

    expect(points.map((p) => [p.ordinal, p.gender])).toEqual([
      [1, 'MALE'],
      [2, 'FEMALE'],
      [3, 'NEUTRAL'],
    ])
  })

  it('marks ábendingar within the benchmark and reads their tooltip off the dispersion row', () => {
    const [woman, neutral] = build(
      [point(2, 'FEMALE'), point(3, 'NEUTRAL')],
      decomposition({ employees: [bindingRow(2)] }),
      dispersion([
        { ordinal: 2, expected: 6000 },
        { ordinal: 3, expected: 7000 },
      ]),
    )

    expect(woman.marked).toBe(true)
    expect(woman.detail?.expectedHourlyWage).toBe(6000)
    expect(neutral.marked).toBe(true)
    expect(neutral.detail?.expectedHourlyWage).toBe(7000)
  })

  it('marks the lágmarksmengi over the benchmark and reads its tooltip off the binding row', () => {
    const [woman, neutral] = build(
      [point(2, 'FEMALE'), point(3, 'NEUTRAL')],
      decomposition({
        oskyrtWithinBenchmark: false,
        employees: [bindingRow(2, { inMinimumSet: true })],
      }),
      dispersion([
        { ordinal: 2, expected: 6000 },
        { ordinal: 3, expected: 7000 },
      ]),
    )

    expect(woman.marked).toBe(true)
    expect(woman.detail?.expectedHourlyWage).toBe(5500)
    // Kynsegin are never in the lágmarksmengi.
    expect(neutral.marked).toBe(false)
    expect(neutral.detail?.expectedHourlyWage).toBe(7000)
  })

  it('still marks ábendingar when there is no binding gap (men and kynsegin, no women)', () => {
    const [man, neutral] = build(
      [point(1, 'MALE'), point(3, 'NEUTRAL')],
      decomposition({
        oskyrtAvailable: false,
        oskyrtWithinBenchmark: null,
        employees: [],
      }),
      dispersion([{ ordinal: 3, expected: 7000 }]),
    )

    expect(man.marked).toBe(false)
    expect(man.detail).toBeNull()
    expect(neutral.marked).toBe(true)
  })

  it('keeps rows of a population that is not rendered out of marks and tooltips', () => {
    const [woman, neutral] = build(
      [point(2, 'FEMALE'), point(3, 'NEUTRAL')],
      decomposition({ employees: [bindingRow(2)] }),
      dispersion(
        [
          { ordinal: 2, expected: 6000 },
          { ordinal: 3, expected: 7000 },
        ],
        { population: 'EXCLUDING_MINIMUM_SET' },
      ),
    )

    expect(woman.marked).toBe(false)
    expect(woman.detail?.expectedHourlyWage).toBe(5500)
    expect(neutral.marked).toBe(false)
    expect(neutral.detail).toBeNull()
  })

  it('marks nothing when the view has no ábendingar', () => {
    const points = build(
      [point(1, 'MALE'), point(3, 'NEUTRAL')],
      decomposition({ oskyrtAvailable: false, oskyrtWithinBenchmark: null }),
      dispersion([], { available: false }),
    )

    expect(points.every((p) => !p.marked)).toBe(true)
  })
})

describe('scoreAxisMax', () => {
  const buckets = [{ rangeTo: 500 }, { rangeTo: 1000 }]

  it('runs past the top bucket', () => {
    expect(scoreAxisMax(buckets, [{ score: 400 }], false)).toBe(1250)
  })

  it('runs past the top visible point when the buckets include hidden kynsegin', () => {
    // The top bucket is a kynsegin employee's; "Karlar og konur" hides them.
    expect(scoreAxisMax(buckets, [{ score: 400 }], true)).toBe(500)
  })

  it('runs past the top point without buckets', () => {
    expect(scoreAxisMax([], [{ score: 640 }], false)).toBe(750)
  })
})
