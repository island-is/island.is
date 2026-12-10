import { FC } from 'react'

import type {
  SalaryAnalysisResponseDto,
  SalaryByGenderAndScoreDto,
  SalaryChartPointDto,
  WageGapDecompositionDto,
  WageGapEmployeeDto,
  WageGapPooledFitDto,
} from '@island.is/clients/directorate-of-equality'
import { Box, Divider, Text } from '@island.is/island-ui/core'
import {
  ScatterChart,
  ScatterChartPoint,
} from '@island.is/island-ui/core/charts'
import { useLocale } from '@island.is/localization'

import { messages } from '../../lib/messages'
import {
  formatDeviationLabel,
  formatSalaryAnalysisGenderLabel,
} from '../../utils/salaryAnalysisLabels'
import { hasIdentifiableRegressionFit } from '../../utils/wageGap'
import { formatHourlyWage } from '../EmployeesEditor/utils'

type PayDispersionDto = SalaryAnalysisResponseDto['payDispersion']

type Props = {
  data?: SalaryByGenderAndScoreDto | null
  decomposition?: WageGapDecompositionDto | null
  // The ábendingar of the view on screen: payDispersion in "Með kynsegin",
  // payDispersionWithoutNeutral in "Karlar og konur".
  payDispersion?: PayDispersionDto | null
  // Calculation v5 only (null on v4 and on previews stored before it): every
  // employee with a usable wage. When present it is the only point source.
  chartPoints?: SalaryChartPointDto[] | null
  // "Með kynsegin" view: draw the kynsegin series and say which line the
  // ábendingar are measured from.
  showNeutral?: boolean
}

// What a tooltip says about a point beyond its own score and wage. Comes from
// whichever row decides the point's mark, so it matches the table beside it.
type TooltipDetail = Pick<
  WageGapEmployeeDto,
  'expectedHourlyWage' | 'deviationPercent' | 'payStatus'
>

type ChartPoint = {
  score: number
  regularHourlyWage: number
  gender: WageGapEmployeeDto['gender']
  ordinal: number | null
  detail: TooltipDetail | null
  marked: boolean
}

const RENDERED_PAY_DISPERSION_POPULATION: PayDispersionDto['population'] =
  'ALL_EMPLOYEES'
const NICE_AXIS_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10]
const CURVE_SAMPLES = 48
// Wide enough for the formatted krónur ticks. The label that sits above it is
// the bare unit ("kr./klst."), short enough to centre on the axis — a full
// phrase here overflows the container and gets clipped on the left.
const Y_AXIS_WIDTH = 95

const formatSalary = (value: number) =>
  new Intl.NumberFormat('is-IS').format(Math.round(value)).replaceAll(',', '.')

const niceAxisMax = (dataMax: number) => {
  if (!Number.isFinite(dataMax) || dataMax <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(dataMax))
  const normalised = dataMax / magnitude
  const step =
    NICE_AXIS_STEPS.find((candidate) => normalised <= candidate) ?? 10
  return step * magnitude
}

const isMarked = (
  employee: WageGapEmployeeDto,
  decomposition: WageGapDecompositionDto,
  payDispersionOrdinals: Set<number> | null,
): boolean => {
  if (decomposition.oskyrtWithinBenchmark === false) {
    return employee.inMinimumSet
  }

  return (
    decomposition.oskyrtWithinBenchmark === true &&
    payDispersionOrdinals?.has(employee.ordinal) === true
  )
}

/**
 * Calculation v4, and previews stored before v5: points from the binding
 * decomposition (kynsegin counted with women there), falling back to the
 * unmarked scatter when the gap was blocked. Unchanged from before v5.
 */
const legacyPoints = (
  data: SalaryByGenderAndScoreDto,
  decomposition: WageGapDecompositionDto | null | undefined,
  payDispersionOrdinals: Set<number> | null,
): ChartPoint[] =>
  decomposition?.employees?.length
    ? decomposition.employees.map((employee) => ({
        score: employee.score,
        regularHourlyWage: employee.hourlyWage,
        gender: employee.gender,
        ordinal: employee.ordinal,
        detail: employee,
        marked: isMarked(employee, decomposition, payDispersionOrdinals),
      }))
    : data.dataPoints.map((point) => ({
        score: point.score,
        regularHourlyWage: point.regularHourlyWage,
        gender: point.gender,
        ordinal: null,
        detail: null,
        marked: false,
      }))

/**
 * Calculation v5: every usable employee from chartPoints, kynsegin included.
 * decomposition.employees holds men and women only and is empty whenever the
 * binding gap is blocked, so it can only mark and describe, never supply.
 *
 * Over the benchmark the marks are the lágmarksmengi; otherwise (within it, or
 * no binding gap at all) they are the view's ábendingar. The tooltip reads the
 * row behind the mark first, so it agrees with the table that lists it.
 */
export const v5Points = (
  chartPoints: SalaryChartPointDto[],
  decomposition: WageGapDecompositionDto | null | undefined,
  payDispersion: PayDispersionDto | null | undefined,
  payDispersionOrdinals: Set<number> | null,
): ChartPoint[] => {
  const bindingRows = new Map(
    (decomposition?.employees ?? []).map((row) => [row.ordinal, row]),
  )
  const dispersionRows = new Map(
    (payDispersion?.employees ?? []).map((row) => [row.employeeOrdinal, row]),
  )
  const overBenchmark = decomposition?.oskyrtWithinBenchmark === false
  const marksAbendingar = !overBenchmark && marksPayDispersion(decomposition)

  return chartPoints.map((point) => {
    const bindingRow = bindingRows.get(point.ordinal)
    // Same gate as the marks: rows of a population that is not rendered stay
    // out of the tooltip too.
    const dispersionRow =
      payDispersionOrdinals === null
        ? undefined
        : dispersionRows.get(point.ordinal)
    return {
      score: point.score,
      regularHourlyWage: point.hourlyWage,
      gender: point.gender,
      ordinal: point.ordinal,
      detail: overBenchmark
        ? bindingRow ?? dispersionRow ?? null
        : dispersionRow ?? bindingRow ?? null,
      marked: overBenchmark
        ? bindingRow?.inMinimumSet === true
        : marksAbendingar && payDispersionOrdinals?.has(point.ordinal) === true,
    }
  })
}

export const scoreAxisMax = (
  scoreBuckets: Array<{ rangeTo: number }>,
  points: Array<{ score: number }>,
  bucketsCoverHiddenPoints: boolean,
): number => {
  const scoreMax =
    scoreBuckets.length > 0 && !bucketsCoverHiddenPoints
      ? Math.max(...scoreBuckets.map((bucket) => bucket.rangeTo))
      : Math.max(...points.map((point) => point.score), 0)
  return Math.max(250, Math.ceil((scoreMax + 100) / 250) * 250)
}

// Ábendingar are marked when the gap is within the benchmark, and also when
// there is no binding gap to judge (e.g. men and kynsegin, no women): the
// ábendingar still exist then and are listed in the table below.
const marksPayDispersion = (
  decomposition: WageGapDecompositionDto | null | undefined,
) =>
  decomposition?.oskyrtWithinBenchmark === true ||
  decomposition?.oskyrtAvailable === false

const toScatterPoint = (
  point: ChartPoint,
  markedLabel: string | null,
  markedIsDeviation: boolean,
  formatMessage: ReturnType<typeof useLocale>['formatMessage'],
): ScatterChartPoint => {
  const tooltipMessages = messages.salaryAnalysis.chartTooltip
  const { detail, ordinal } = point
  const rows: { label: string; value: string }[] = []

  if (ordinal != null) {
    rows.push({
      label: formatMessage(tooltipMessages.gender),
      value: formatSalaryAnalysisGenderLabel(point.gender, formatMessage),
    })
  }
  rows.push({
    label: formatMessage(tooltipMessages.score),
    value: String(Math.round(point.score)),
  })
  rows.push({
    label: formatMessage(tooltipMessages.salary),
    value: formatHourlyWage(point.regularHourlyWage),
  })
  if (detail) {
    rows.push({
      label: formatMessage(tooltipMessages.expected),
      value: formatHourlyWage(detail.expectedHourlyWage),
    })
    rows.push({
      label: formatMessage(tooltipMessages.deviation),
      // The shared helper, not a locally assembled string: this is the same
      // figure the úrbótaáætlun and ábendingar tables show, so it goes through
      // the same localised `deviationCell` template rather than hardcoding the
      // "{value}% ({status})" shape a third time.
      value: formatDeviationLabel(
        detail.deviationPercent,
        detail.payStatus,
        formatMessage,
      ),
    })
  }

  return {
    x: point.score,
    y: point.regularHourlyWage,
    marked: point.marked,
    tooltip: {
      title:
        ordinal != null
          ? `${formatMessage(tooltipMessages.employee)} ${ordinal}`
          : formatMessage(messages.salaryAnalysis.chart.title),
      rows,
      note:
        point.marked && markedLabel
          ? {
              text: markedLabel,
              color: markedIsDeviation ? 'red600' : undefined,
            }
          : undefined,
    },
  }
}

/**
 * The curve in words: how fast it rises, and one real point on it.
 *
 * Ritstjórn also prints R² here; the application deliberately does not. It
 * answers "how much do the stig explain", a question for whoever reviews the
 * report rather than for the employer filling it in.
 */
const RegressionReadout = ({ fit }: { fit?: WageGapPooledFitDto | null }) => {
  const { formatMessage } = useLocale()
  const t = messages.salaryAnalysis.chartRegression

  // xSumSquares is the identifiability test the API documents — a degenerate fit
  // comes back with slope 0, not null, which would otherwise be printed as a
  // confident "0,0% á hver 100 stig".
  if (!hasIdentifiableRegressionFit(fit)) {
    return (
      <Text variant="small" color="dark300">
        {formatMessage(t.unavailable)}
      </Text>
    )
  }

  // exp(slope · 100) − 1: the compounded proportional rise over 100 stig. Not
  // slope · 100, which is the log-space increment and understates it.
  const growthPercent = (Math.exp(fit.slope * 100) - 1) * 100

  // A real point ON the curve, at the cohort's own mean score — deliberately not
  // exp(intercept), which is pay at zero stig: outside any support, and easy to
  // misread as a floor.
  const expectedAtMeanScore =
    fit.xMean != null ? Math.exp(fit.intercept + fit.slope * fit.xMean) : null

  const rows: { label: string; value: string; hint: string }[] = [
    {
      label: formatMessage(t.growthLabel),
      value: `${growthPercent.toLocaleString('is-IS', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}%`,
      hint: formatMessage(t.growthHint),
    },
  ]

  if (expectedAtMeanScore != null) {
    rows.push({
      label: formatMessage(t.atMeanLabel),
      value: formatHourlyWage(expectedAtMeanScore),
      hint: formatMessage(t.atMeanHint),
    })
  }

  return (
    <Box>
      <Box marginTop={0} marginBottom={1}>
        <Text variant="small" color="dark300">
          {formatMessage(t.note)}
        </Text>
      </Box>
      {rows.map((row) => (
        <Box
          key={row.label}
          display="flex"
          columnGap={2}
          marginTop={1}
          flexWrap="wrap"
        >
          <Text variant="small" fontWeight="semiBold">
            {row.label}
          </Text>
          <Text variant="small">{row.value}</Text>
          <Text variant="small" color="dark300">
            {row.hint}
          </Text>
        </Box>
      ))}
    </Box>
  )
}

export const SalaryDistributionChart: FC<Props> = ({
  data,
  decomposition,
  payDispersion,
  chartPoints,
  showNeutral = false,
}) => {
  const { formatMessage } = useLocale()
  const m = messages.salaryAnalysis.chart

  if (!data) return null

  const fit = decomposition?.pooledFit
  const hasFit = hasIdentifiableRegressionFit(fit)
  const predict = (score: number) =>
    hasFit ? Math.exp(fit.intercept + fit.slope * score) : 0
  const payDispersionMarkedOrdinals =
    payDispersion?.available &&
    payDispersion.population === RENDERED_PAY_DISPERSION_POPULATION
      ? new Set(payDispersion.employees.map((row) => row.employeeOrdinal))
      : null

  const isV5 = chartPoints != null
  const allPoints: ChartPoint[] = isV5
    ? v5Points(
        chartPoints,
        decomposition,
        payDispersion,
        payDispersionMarkedOrdinals,
      )
    : legacyPoints(data, decomposition, payDispersionMarkedOrdinals)
  // "Karlar og konur" reads as if kynsegin did not exist.
  const points = allPoints.filter(
    (point) => showNeutral || !isV5 || point.gender !== 'NEUTRAL',
  )

  if (points.length === 0) return null

  const malePoints = points.filter((point) => point.gender === 'MALE')
  // v4 counted kynsegin with women, so its second series is everyone else.
  const femalePoints = points.filter((point) =>
    isV5 ? point.gender === 'FEMALE' : point.gender !== 'MALE',
  )
  const neutralPoints = isV5
    ? points.filter((point) => point.gender === 'NEUTRAL')
    : []
  const markedIsDeviation = decomposition?.oskyrtWithinBenchmark === false
  const markedLabel = markedIsDeviation
    ? formatMessage(messages.salaryAnalysis.chartMarkedLegend.minimumSet)
    : decomposition?.oskyrtWithinBenchmark === true ||
      (isV5 && marksPayDispersion(decomposition))
    ? formatMessage(messages.salaryAnalysis.chartMarkedLegend.abending)
    : null
  const hasMarked = points.some((point) => point.marked)

  const xAxisMax = scoreAxisMax(
    data.scoreBuckets,
    points,
    // DMR's buckets include kynsegin, so "Karlar og konur" ignores them.
    isV5 && !showNeutral,
  )
  // The curve is the men vs women fit. On v5 it spans men and women only, in
  // both views: kynsegin scores are outside what it was fitted on, and the line
  // must not move when the view switches.
  const scores = (
    isV5 ? allPoints.filter((point) => point.gender !== 'NEUTRAL') : points
  ).map((point) => point.score)
  const curveFrom = Math.min(...scores)
  const curveTo = Math.max(...scores)
  const regressionData = hasFit
    ? Array.from({ length: CURVE_SAMPLES + 1 }, (_, i) => {
        const score = curveFrom + ((curveTo - curveFrom) * i) / CURVE_SAMPLES
        return { score, regularHourlyWage: predict(score) }
      })
    : []

  const allY = [
    ...points.map((point) => point.regularHourlyWage),
    ...regressionData.map((point) => point.regularHourlyWage),
  ]
  const yMax = niceAxisMax(Math.max(...allY, 1))
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((fraction) =>
    Math.round(yMax * fraction),
  )

  const tooltipMarkedLabel = hasMarked ? markedLabel : null
  const toPoint = (point: ChartPoint) =>
    toScatterPoint(point, tooltipMarkedLabel, markedIsDeviation, formatMessage)

  return (
    <Box display="flex" flexDirection="column" rowGap={2} marginBottom={4}>
      <Text variant="h4" as="h3">
        {formatMessage(m.title)}
      </Text>
      <Text>{formatMessage(m.intro)}</Text>

      <ScatterChart
        title={formatMessage(m.title)}
        dataTable={{
          caption: formatMessage(m.title),
          titleHeader: formatMessage(
            messages.salaryAnalysis.chartTooltip.employee,
          ),
          noteHeader: tooltipMarkedLabel ?? undefined,
        }}
        series={[
          {
            name: formatMessage(m.legendMale),
            color: 'blue400',
            points: malePoints.map(toPoint),
          },
          {
            name: formatMessage(m.legendNonMale),
            color: 'purple400',
            shape: 'diamond',
            points: femalePoints.map(toPoint),
          },
          ...(neutralPoints.length > 0
            ? [
                {
                  name: formatMessage(m.legendNeutral),
                  color: 'mint600' as const,
                  points: neutralPoints.map(toPoint),
                },
              ]
            : []),
        ]}
        line={
          regressionData.length > 0
            ? {
                name: formatMessage(m.legendCurve),
                color: 'roseTinted400',
                points: regressionData.map((point) => ({
                  x: point.score,
                  y: point.regularHourlyWage,
                })),
              }
            : undefined
        }
        markedLegendLabel={tooltipMarkedLabel ?? undefined}
        xAxis={{
          label: formatMessage(m.xAxisLabel),
          domain: [0, xAxisMax],
          ticks: Array.from(
            { length: Math.ceil(xAxisMax / 250) + 1 },
            (_, i) => i * 250,
          ),
        }}
        yAxis={{
          label: formatMessage(m.yAxisLabel),
          domain: [0, yMax],
          ticks: yTicks,
          tickFormatter: formatSalary,
          width: Y_AXIS_WIDTH,
        }}
      />

      {isV5 && showNeutral && (
        <Text variant="small" color="dark300">
          {formatMessage(m.abendingarLineNote)}
        </Text>
      )}

      <RegressionReadout fit={fit} />

      {/* Closes the chart block before the extra-pay charts. rowGap already
          supplies 16px above, so the extra 16px here matches the 32px the
          container's marginBottom leaves below — a divider only reads as a
          separator when the space either side of it is equal. */}
      <Box marginTop={2}>
        <Divider />
      </Box>
    </Box>
  )
}
