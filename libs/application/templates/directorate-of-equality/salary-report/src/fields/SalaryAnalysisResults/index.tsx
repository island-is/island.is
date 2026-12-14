import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFormContext } from 'react-hook-form'
import { useMutation } from '@apollo/client'

import { UPDATE_APPLICATION_EXTERNAL_DATA } from '@island.is/application/graphql'
import { FieldBaseProps } from '@island.is/application/types'
import type {
  NeutralGapDirectionEnum,
  SalaryAnalysisResponseDto,
} from '@island.is/clients/directorate-of-equality'
import {
  AlertMessage,
  Box,
  Button,
  LoadingDots,
  StatisticCard,
  Text,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'

import { messages } from '../../lib/messages'
import {
  ApiActions,
  draftActionId,
  ScreenIds,
  States,
} from '../../utils/constants'
import {
  buildPayComponentsBreakdown,
  fromBenefitsBreakdown,
} from '../../utils/payComponents'
import { getProviderErrorMessage } from '../../utils/providerError'
import {
  getProviderSuccessData,
  type ProviderExternalData,
} from '../../utils/providerResult'
import {
  type AnalysisExternalData,
  getSalaryAnalysisResult,
  navigationAnswersForAnalysisResult,
} from '../../utils/salaryAnalysisNavigation'
import type { ReportEmployeeDto } from '../../utils/types'
import {
  deriveWageGapState,
  formatPercentMagnitude,
  neutralComparisonWarnings,
} from '../../utils/wageGap'
import { formatHourlyWage } from '../EmployeesEditor/utils'
import { PayComponentsChart } from './PayComponentsChart'
import { PayDispersionTable } from './PayDispersionTable'
import { type ResultsView, ResultsViewSwitch } from './ResultsViewSwitch'
import { SalaryDistributionChart } from './SalaryDistributionChart'

type Props = FieldBaseProps

export const SalaryAnalysisResults: FC<React.PropsWithChildren<Props>> = ({
  application,
  answerQuestions,
  setBeforeSubmitCallback,
  goToScreen,
}) => {
  const { formatMessage, lang: locale } = useLocale()
  // Read off the state, not off hidePostponeCheckbox: this decides whether the
  // analysis is ever recomputed, which the state governs — DRAFT owns the live
  // draft, the review states own the submitted snapshot. This screen renders no
  // checkbox of its own, so it no longer reads that prop at all.
  //
  // The postpone checkbox itself lives in OutlierGroupPanel, which still takes
  // hidePostponeCheckbox from SalaryImprovementPlan.
  const isDraftPhase = application.state === States.DRAFT
  /**
   * Pay components come from the analysis itself (`benefitsBreakdown`, from
   * calculation v5), so they always describe the same draft as the gap.
   *
   * Previews stored before v5 have no breakdown. Those only exist in the
   * review states, which never re-analyse, so they still derive one from the
   * employee list stored beside the analysis. Neither POSTPONED nor
   * DRAFT_RETRY exposes a screen that can edit that list, so it is the one the
   * report was submitted with.
   */
  const storedEmployees = useMemo(
    () =>
      isDraftPhase
        ? undefined
        : getProviderSuccessData(
            application.externalData.draftEmployees as
              | ProviderExternalData<{ employees: ReportEmployeeDto[] }>
              | undefined,
          )?.employees,
    [application.externalData.draftEmployees, isDraftPhase],
  )
  const [view, setView] = useState<ResultsView>('menAndWomen')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  // The review states never ask on their own (see the auto-analyse effect
  // below), so nothing is pending there — start as "asked" so a missing stored
  // analysis lands on its own banner with the manual retry instead of an
  // endless spinner.
  const [hasRequestedAnalysis, setHasRequestedAnalysis] = useState(
    () =>
      !isDraftPhase ||
      Boolean(getSalaryAnalysisResult(application.externalData)),
  )
  const [hasError, setHasError] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | undefined>()
  const [result, setResult] = useState<SalaryAnalysisResponseDto | undefined>(
    () => getSalaryAnalysisResult(application.externalData),
  )

  const [updateApplicationExternalData] = useMutation(
    UPDATE_APPLICATION_EXTERNAL_DATA,
  )
  const { setValue } = useFormContext()

  // answerQuestions is a fresh arrow on every shell render, so it must never be
  // an effect dependency: the ANSWER it dispatches re-renders the shell, which
  // hands down a new identity, which re-fires the effect — a render loop. The
  // ref keeps the latest callback while the effect stays keyed to the result.
  const answerQuestionsRef = useRef(answerQuestions)

  useEffect(() => {
    answerQuestionsRef.current = answerQuestions
  }, [answerQuestions])

  /**
   * The navigation flags have to reach the FORM, not just the shell's answer
   * state. answerQuestions dispatches ANSWER, which updates the in-memory
   * answers — enough for the sidebar and for screen navigability to refresh
   * immediately — but the screen's own submit then merges its react-hook-form
   * payload over that, and RHF was reset from the *persisted* answers. So a
   * stale salaryAnalysis silently reverts the flag (and an undefined one wipes
   * the whole object), which sends the úrbótaáætlun screen non-navigable and
   * hands the applicant straight to the overview. It bites hardest on the
   * re-analysis path: editing the data upward has to reopen the plan screen
   * when the new result carries real lágmarksmengi outliers. setValue puts
   * those flags in the submitted data, so they survive that merge and persist
   * for the next visit.
   */
  const applyNavigationAnswers = useCallback(
    (analysis: SalaryAnalysisResponseDto, resetReviewed: boolean) => {
      const answers = navigationAnswersForAnalysisResult(analysis, {
        resetReviewed,
      })
      const {
        hasMinimumSetOutliers,
        benchmarkVerdict,
        adjustedGapPercent,
        adjustedGapDirection,
        outlierPlanReviewed,
      } = answers.salaryAnalysis

      setValue('salaryAnalysis.hasMinimumSetOutliers', hasMinimumSetOutliers)
      setValue('salaryAnalysis.benchmarkVerdict', benchmarkVerdict)
      // Absent means the gap was not computable — leave any earlier figure be
      // rather than writing undefined over it.
      if (typeof adjustedGapPercent === 'number') {
        setValue('salaryAnalysis.adjustedGapPercent', adjustedGapPercent)
        setValue('salaryAnalysis.adjustedGapDirection', adjustedGapDirection)
      }
      // Absent means "leave it alone" — a plan already signed off must not be
      // reopened just because this screen re-mounted.
      if (typeof outlierPlanReviewed === 'boolean') {
        setValue('salaryAnalysis.outlierPlanReviewed', outlierPlanReviewed)
      }

      answerQuestionsRef.current?.(answers)
    },
    [setValue],
  )

  const handleAnalyze = useCallback(async () => {
    setHasRequestedAnalysis(true)
    setIsAnalyzing(true)
    setHasError(false)
    setErrorMessage(undefined)
    try {
      const res = await updateApplicationExternalData({
        variables: {
          input: {
            id: application.id,
            dataProviders: [
              {
                actionId: draftActionId(ApiActions.analyzeSalaryReport),
                order: 0,
              },
            ],
          },
          locale,
        },
      })
      const externalData =
        res.data?.updateApplicationExternalData.externalData ?? {}
      const salaryAnalysisResult = externalData.salaryAnalysisResult as
        | AnalysisExternalData
        | undefined
      const analysis = getProviderSuccessData(salaryAnalysisResult)

      if (analysis) {
        applyNavigationAnswers(analysis, true)
        setResult(analysis)
      } else {
        setErrorMessage(getProviderErrorMessage(salaryAnalysisResult?.reason))
        setHasError(true)
      }
    } catch (error) {
      console.error('Failed to analyze salary report', error)
      setHasError(true)
    } finally {
      setIsAnalyzing(false)
    }
  }, [
    application.id,
    applyNavigationAnswers,
    locale,
    updateApplicationExternalData,
  ])

  // Draft phase only. There the applicant shouldn't have to press a button to
  // see results, and the draft can have changed since the last visit
  // (re-imported workbook, edited criteria, edited employees) with nothing here
  // to know that and invalidate a cached `result`, so always recompute rather
  // than trusting the last analysis.
  //
  // The review states are the opposite case: the stored analysis IS the one the
  // report was submitted with, and no screen they expose can change the data it
  // was computed from. Recomputing on arrival would re-run the analysis every
  // time the applicant stepped back onto this screen to read the outliers their
  // úrbótaáætlun explains — and would replace the snapshot the plan was written
  // against. So they seed from the stored externalData and leave it alone; the
  // recalculate button below stays as the manual escape hatch for the case
  // where no snapshot is stored at all.
  useEffect(() => {
    if (!isDraftPhase) return
    handleAnalyze()
  }, [handleAnalyze, isDraftPhase])

  // Re-assert the flags whenever a result appears, so the conditional
  // úrbótaáætlun subsection and the overview gate resolve on a restored draft
  // too — not just immediately after a fresh analysis.
  useEffect(() => {
    if (!result) return
    applyNavigationAnswers(result, false)
  }, [applyNavigationAnswers, result])

  useEffect(() => {
    if (!setBeforeSubmitCallback) return
    setBeforeSubmitCallback(async () => {
      if (isAnalyzing) {
        return [false, formatMessage(messages.salaryAnalysis.results.analyzing)]
      }
      if (hasError) {
        return [
          false,
          errorMessage ??
            formatMessage(messages.salaryAnalysis.results.analyzeError),
        ]
      }
      if (!result) {
        return [
          false,
          formatMessage(messages.salaryAnalysis.results.noAnalysisMessage),
        ]
      }

      applyNavigationAnswers(result, false)
      return [true, null]
    })
  }, [
    setBeforeSubmitCallback,
    isAnalyzing,
    hasError,
    errorMessage,
    formatMessage,
    result,
    applyNavigationAnswers,
  ])

  const totals = result?.regularHourlyWageByScoreAll?.totals
  const decomposition = result?.wageGapDecomposition
  const outlierCount = result?.outliers?.length ?? 0
  const gapState = deriveWageGapState(decomposition, outlierCount)
  // The one switch for every kynsegin element (calculation v5 with kynsegin in
  // the data). Null or absent on v4, on previews stored before v5, and when
  // there are no kynsegin: those render exactly as before.
  const neutralComparison = result?.neutralComparison ?? null
  const showNeutral = neutralComparison != null && view === 'withNeutral'
  // "Karlar og konur" reads as if kynsegin did not exist, like the salary PDF.
  const payDispersion =
    neutralComparison != null && !showNeutral
      ? result?.payDispersionWithoutNeutral ?? null
      : result?.payDispersion
  const benefitsBreakdown = result?.benefitsBreakdown
  const payComponents = useMemo(
    () =>
      benefitsBreakdown
        ? fromBenefitsBreakdown(benefitsBreakdown, showNeutral)
        : storedEmployees
        ? buildPayComponentsBreakdown(storedEmployees)
        : null,
    [benefitsBreakdown, showNeutral, storedEmployees],
  )
  const r = messages.salaryAnalysis.results

  // An overshooting set still gets the plain over-benchmark banner — the list
  // is the right list to account for. What differs is the note beneath it.
  const isOvershoot = gapState.kind === 'overBenchmarkOvershoots'
  const bannerKind: Exclude<typeof gapState.kind, 'overBenchmarkOvershoots'> =
    isOvershoot ? 'overBenchmark' : gapState.kind

  // Magnitude plus an explicit direction word — never the signed figure. The
  // old card rendered totals.wageGapPercent, the asymmetric (male − female) /
  // male form, which reads -4,2% when women out-earn men.
  const directionLabel = (direction?: 'FEMALE' | 'MALE' | 'NONE') =>
    formatMessage(
      direction === 'FEMALE'
        ? r.directionWomen
        : direction === 'MALE'
        ? r.directionMen
        : r.directionNone,
    )

  const gapContent = (
    percent: number,
    direction?: 'FEMALE' | 'MALE' | 'NONE',
    fractionDigits?: number,
  ) =>
    formatMessage(r.gapWithDirection, {
      value: formatPercentMagnitude(percent, fractionDigits),
      direction: directionLabel(direction),
    })

  // Each tier is gated on its own availability flag: the raw gap and the
  // leiðréttur gap can be blocked independently.
  const showRawGap =
    decomposition?.rawGapAvailable === true &&
    typeof decomposition.rawGapPercent === 'number'
  const showAdjustedGap =
    decomposition?.oskyrtAvailable === true &&
    typeof decomposition.oskyrtPercent === 'number'
  const rawGapSubtext =
    showRawGap && decomposition
      ? formatMessage(r.rawGapSubtext, {
          value: formatPercentMagnitude(
            decomposition.rawGapPercent as number,
            2,
          ),
          direction: directionLabel(decomposition.rawGapDirection),
        })
      : undefined
  const formatBenchmark = (value: number) => formatPercentMagnitude(value, 2)

  const neutralDirectionLabel = (direction?: NeutralGapDirectionEnum | null) =>
    formatMessage(
      direction === 'NEUTRAL'
        ? r.directionNeutral
        : direction === 'MALE'
        ? r.directionMen
        : r.directionNone,
    )
  const neutralGapContent = (
    percent: number,
    direction?: NeutralGapDirectionEnum | null,
  ) =>
    formatMessage(r.gapWithDirection, {
      value: formatPercentMagnitude(percent, 2),
      direction: neutralDirectionLabel(direction),
    })
  const neutralHeadcount = decomposition?.counts.neutral ?? 0

  // Soft warnings — the figures are computed but must be shown caveated. Each
  // code is named explicitly and anything unrecognised is dropped: DMR can add
  // a fourth code, and a catch-all would caption it "starfsmatsstig eru þau
  // sömu hjá öllum starfsmönnum", a specific claim that may be false.
  const warningMessages = (decomposition?.warnings ?? [])
    .map((warning) => {
      switch (warning) {
        case 'ROWS_EXCLUDED_NON_POSITIVE_WAGE':
          return formatMessage(r.warningRowsExcluded, {
            excluded: decomposition?.counts.excluded ?? 0,
          })
        case 'NO_SCORE_OVERLAP':
          return formatMessage(r.warningNoScoreOverlap)
        case 'NO_SCORE_VARIATION':
          return formatMessage(r.warningNoScoreVariation)
        // Read off the headcount below, and only in "Með kynsegin".
        case 'NEUTRAL_EXCLUDED_FROM_GAP':
        default:
          return undefined
      }
    })
    .filter((message): message is string => Boolean(message))
  // "Karlar og konur" never mentions kynsegin; "Með kynsegin" says they are
  // not part of the men vs women gap, whether or not that gap was computable.
  if (showNeutral && neutralHeadcount > 0) {
    warningMessages.unshift(
      formatMessage(r.warningNeutralExcludedFromGap, {
        count: neutralHeadcount,
      }),
    )
  }

  const body = (
    <Box>
      {isDraftPhase && (
        <Box marginBottom={3}>
          <Button
            variant="ghost"
            size="small"
            preTextIcon="arrowBack"
            disabled={isAnalyzing}
            onClick={() => goToScreen?.(ScreenIds.criteria)}
          >
            {formatMessage(messages.salaryAnalysis.results.reviewDataButton)}
          </Button>
        </Box>
      )}

      {(isAnalyzing || (!result && !hasRequestedAnalysis)) && (
        <Box display="flex" justifyContent="center" paddingY={5}>
          <LoadingDots />
        </Box>
      )}

      {hasError && (
        <Box marginBottom={3}>
          <AlertMessage
            type="error"
            message={
              errorMessage ??
              formatMessage(messages.salaryAnalysis.results.analyzeError)
            }
          />
          {isDraftPhase && (
            <Box marginTop={2}>
              <Button
                variant="ghost"
                size="small"
                icon="reload"
                onClick={handleAnalyze}
                disabled={isAnalyzing}
              >
                {formatMessage(
                  messages.salaryAnalysis.results.recalculateButton,
                )}
              </Button>
            </Box>
          )}
        </Box>
      )}

      {!isAnalyzing && !hasError && !result && hasRequestedAnalysis && (
        <Box marginBottom={3}>
          <AlertMessage
            type="info"
            title={formatMessage(r.unknownTitle)}
            message={formatMessage(r.noAnalysisMessage)}
          />
          {isDraftPhase && (
            <Box marginTop={2}>
              <Button
                variant="ghost"
                size="small"
                icon="reload"
                onClick={handleAnalyze}
              >
                {formatMessage(r.recalculateButton)}
              </Button>
            </Box>
          )}
        </Box>
      )}

      {result && neutralComparison != null && (
        <ResultsViewSwitch value={view} onChange={setView} />
      )}

      {/* The leiðréttur gap leads, with the verdict judged on it directly
          beneath: it is the figure the regulation sets the benchmark for. */}
      {result && (
        <Box marginBottom={5}>
          <Text variant="h4" as="h3" marginBottom={1}>
            {formatMessage(r.adjustedGapGroupTitle)}
          </Text>
          <Text marginBottom={3}>{formatMessage(r.adjustedGapGroupIntro)}</Text>

          {showAdjustedGap && decomposition && (
            <Box display="flex" marginBottom={3}>
              <StatisticCard
                title={formatMessage(r.adjustedGapLabel)}
                content={gapContent(
                  decomposition.oskyrtPercent as number,
                  decomposition.oskyrtDirection,
                  2,
                )}
                subtext={formatMessage(r.benchmarkFootnote, {
                  benchmark: formatBenchmark(decomposition.benchmarkPercent),
                })}
                color="purple"
              />
            </Box>
          )}

          {warningMessages.length > 0 && (
            <Box marginBottom={3}>
              <Text variant="small" fontWeight="semiBold">
                {formatMessage(r.warningsTitle)}
              </Text>
              {warningMessages.map((message) => (
                <Text key={message} variant="small">
                  {message}
                </Text>
              ))}
            </Box>
          )}

          <AlertMessage
            type={
              gapState.kind === 'withinBenchmark'
                ? 'success'
                : gapState.kind === 'notComputable' ||
                  gapState.kind === 'unknown'
                ? 'info'
                : 'warning'
            }
            title={formatMessage(r[`${bannerKind}Title`])}
            message={
              gapState.kind === 'withinBenchmark'
                ? formatMessage(r.withinBenchmarkMessage, {
                    benchmark: formatBenchmark(gapState.benchmarkPercent),
                  })
                : gapState.kind === 'overBenchmark' ||
                  gapState.kind === 'overBenchmarkOvershoots'
                ? formatMessage(r.overBenchmarkMessage, {
                    benchmark: formatBenchmark(gapState.benchmarkPercent),
                    count: gapState.outlierCount,
                  })
                : gapState.kind === 'overBenchmarkNoList'
                ? formatMessage(
                    gapState.reason === 'noCarriers'
                      ? r.overBenchmarkNoCarriersMessage
                      : r.overBenchmarkAllOvershootMessage,
                    {
                      benchmark: formatBenchmark(gapState.benchmarkPercent),
                    },
                  )
                : gapState.kind === 'notComputable'
                ? // Each blocker is named explicitly. Falling through to the
                  // male-cohort wording on an empty or unrecognised blocker list
                  // would assert "engir karlar" about a company that may have
                  // plenty.
                  gapState.blockers.includes('EMPTY_FEMALE_COHORT')
                  ? formatMessage(r.notComputableNoWomenMessage, {
                      male: gapState.counts.male,
                    })
                  : gapState.blockers.includes('EMPTY_MALE_COHORT')
                  ? formatMessage(r.notComputableNoMenMessage, {
                      female: gapState.counts.female,
                    })
                  : formatMessage(r.unknownMessage)
                : formatMessage(r.unknownMessage)
            }
          />

          {isOvershoot && (
            <Box marginTop={2}>
              <AlertMessage
                type="info"
                title={formatMessage(r.overshootTitle)}
                message={formatMessage(r.overshootMessage)}
              />
            </Box>
          )}
        </Box>
      )}

      {/* The óleiðréttur gap is display-only context, so it sits with the
          averages it is computed from rather than beside the gated figure. */}
      {(totals || rawGapSubtext) && (
        <Box marginBottom={5}>
          <Text variant="h4" as="h3" marginBottom={1}>
            {formatMessage(r.meanHourlyWageGroupTitle)}
          </Text>
          <Text marginBottom={3}>
            {formatMessage(r.meanHourlyWageGroupIntro)}
          </Text>
          {totals && (
            <Box
              display="flex"
              columnGap={[0, 0, 0, 4]}
              rowGap={[2, 2, 2, 0]}
              flexDirection={['column', 'column', 'column', 'row']}
            >
              <StatisticCard
                title={formatMessage(r.maleLabel)}
                content={formatHourlyWage(totals.maleAverageSalary)}
              />
              <StatisticCard
                title={formatMessage(r.femaleLabel)}
                content={formatHourlyWage(totals.femaleAverageSalary)}
              />
              {showNeutral && neutralComparison && (
                <StatisticCard
                  title={formatMessage(r.neutralLabel)}
                  content={
                    neutralComparison.meanHourlyWageNeutral != null
                      ? formatHourlyWage(
                          neutralComparison.meanHourlyWageNeutral,
                        )
                      : '–'
                  }
                  // The rows the mean is over, not the full headcount.
                  subtext={formatMessage(r.neutralCountSubtext, {
                    count: neutralComparison.counts.neutral,
                  })}
                />
              )}
            </Box>
          )}
          {rawGapSubtext && (
            <Box marginTop={2}>
              <Text variant="small" color="dark350">
                {rawGapSubtext}
              </Text>
            </Box>
          )}
        </Box>
      )}

      {/* For information only: no verdict, no benchmark, no list. It never
          touches the men vs women result above. */}
      {showNeutral && neutralComparison && (
        <Box marginBottom={5}>
          <Text variant="h4" as="h3" marginBottom={1}>
            {formatMessage(r.neutralComparisonTitle)}
          </Text>
          <Text marginBottom={3}>
            {formatMessage(r.neutralComparisonIntro)}
          </Text>
          {neutralComparison.blockers.length > 0 ? (
            neutralComparison.blockers.map((blocker) => (
              <Text key={blocker} marginBottom={2}>
                {formatMessage(
                  blocker === 'EMPTY_MALE_COHORT'
                    ? r.neutralBlockedNoMen
                    : r.neutralBlockedNoNeutral,
                )}
              </Text>
            ))
          ) : (
            <Box
              display="flex"
              columnGap={[0, 0, 0, 4]}
              rowGap={[2, 2, 2, 0]}
              flexDirection={['column', 'column', 'column', 'row']}
              marginBottom={2}
            >
              {typeof neutralComparison.oskyrtPercent === 'number' && (
                <StatisticCard
                  title={formatMessage(r.neutralAdjustedGapLabel)}
                  content={neutralGapContent(
                    neutralComparison.oskyrtPercent,
                    neutralComparison.oskyrtDirection,
                  )}
                />
              )}
              {typeof neutralComparison.rawGapPercent === 'number' && (
                <StatisticCard
                  title={formatMessage(r.neutralRawGapLabel)}
                  content={neutralGapContent(
                    neutralComparison.rawGapPercent,
                    neutralComparison.rawGapDirection,
                  )}
                />
              )}
            </Box>
          )}
          <Text variant="small" color="dark350">
            {formatMessage(r.neutralComparisonCounts, {
              male: neutralComparison.counts.male,
              neutral: neutralComparison.counts.neutral,
            })}
          </Text>
          {neutralComparisonWarnings(neutralComparison).map((warning) => (
            <Text key={warning} variant="small" marginTop={1}>
              {formatMessage(
                warning === 'NO_SCORE_OVERLAP'
                  ? r.neutralWarningNoScoreOverlap
                  : r.neutralWarningNoScoreVariation,
              )}
            </Text>
          ))}
          {neutralComparison.counts.excluded > 0 && (
            <Text variant="small" marginTop={1}>
              {formatMessage(r.warningNeutralRowsExcluded, {
                excluded: neutralComparison.counts.excluded,
              })}
            </Text>
          )}
        </Box>
      )}

      <SalaryDistributionChart
        data={result?.regularHourlyWageByScoreAll}
        decomposition={decomposition}
        payDispersion={payDispersion}
        chartPoints={result?.chartPoints}
        showNeutral={showNeutral}
      />

      <PayComponentsChart
        data={payComponents}
        womenOnly={Boolean(benefitsBreakdown)}
      />

      <PayDispersionTable payDispersion={payDispersion} />
    </Box>
  )

  return body
}
