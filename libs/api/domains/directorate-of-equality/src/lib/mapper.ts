import {
  ApiKeyDto,
  ApiKeyOriginEnum,
  ApplicationCompanyDto,
  ApplicationReportChannelEnum,
  ApplicationReportDetailDto,
  CompanyObligationStatusEnum,
  CompanyPartnerDelegationDto,
  ApplicationReportListItemDto,
  CompanyReportDto,
  PartnerClientKeyDto,
  PartnerClientApplicationApplicantDto,
  PartnerClientApplicationStatusEnum,
  NeutralComparisonBlockerEnum,
  NeutralComparisonDto,
  NeutralGapDirectionEnum,
  PartnerProviderDto,
  PayDispersionDto,
  ReportEmployeeOutlierDto,
  ReportStatusEnum,
  ReportTypeEnum,
  SalaryChartPointDto,
  SalaryDataBasisEnum,
  WageGapDecompositionDto,
  WageGapPooledFitDto,
} from '@island.is/clients/directorate-of-equality'

import { AdjustedGap } from './models/adjustedGap.model'
import { ApiKey } from './models/apiKey.model'
import { AvailableServiceProvider } from './models/availableServiceProvider.model'
import { Company } from './models/company.model'
import { Distribution } from './models/distribution.model'
import {
  DirectorateOfEqualityApiKeyType,
  DirectorateOfEqualityGapDirection,
  DirectorateOfEqualityGender,
  DirectorateOfEqualityMarkedKind,
  DirectorateOfEqualityNeutralComparisonBlocker,
  DirectorateOfEqualityNeutralComparisonWarning,
  DirectorateOfEqualityNeutralGapDirection,
  DirectorateOfEqualitySalaryDataBasis,
  DirectorateOfEqualitySubmissionChannel,
  DirectorateOfEqualitySubmissionStatus,
  DirectorateOfEqualitySubmissionType,
  DirectorateOfEqualityServiceProviderApplicationStatus,
} from './models/enums'
import { EqualityPlan } from './models/equalityPlan.model'
import { Gap } from './models/gap.model'
import { ServiceProviderApplication } from './models/serviceProviderApplication.model'
import { ImprovementAction } from './models/improvementAction.model'
import { MeanHourlyWage } from './models/meanHourlyWage.model'
import { NeutralComparison, NeutralGap } from './models/neutralComparison.model'
import { ReportWithContext } from './models/report.model'
import { ReportCompany } from './models/reportCompany.model'
import { ServiceProvider } from './models/serviceProvider.model'
import { Submission } from './models/submission.model'

const CURVE_SAMPLES = 48

type Direction = 'FEMALE' | 'MALE' | 'NONE'
type IdentifiableFit = WageGapPooledFitDto & {
  slope: number
  intercept: number
}

export const mapSubmissionType = (
  type: ReportTypeEnum,
): DirectorateOfEqualitySubmissionType | undefined => {
  switch (type) {
    case ReportTypeEnum.EQUALITY:
      return DirectorateOfEqualitySubmissionType.EQUALITY_PLAN
    case ReportTypeEnum.SALARY:
      return DirectorateOfEqualitySubmissionType.SALARY_REPORT
    default:
      return undefined
  }
}

export const mapSubmissionStatus = (
  status: ReportStatusEnum,
): DirectorateOfEqualitySubmissionStatus => {
  switch (status) {
    case ReportStatusEnum.DRAFT:
    case ReportStatusEnum.SUBMITTED:
    case ReportStatusEnum.IN_REVIEW:
      return DirectorateOfEqualitySubmissionStatus.IN_REVIEW
    case ReportStatusEnum.POSTPONED:
      return DirectorateOfEqualitySubmissionStatus.POSTPONED
    case ReportStatusEnum.APPROVED:
      return DirectorateOfEqualitySubmissionStatus.APPROVED
    case ReportStatusEnum.DENIED:
      return DirectorateOfEqualitySubmissionStatus.REJECTED
    case ReportStatusEnum.SUPERSEDED:
      return DirectorateOfEqualitySubmissionStatus.SUPERSEDED
    case ReportStatusEnum.WITHDRAWN:
      return DirectorateOfEqualitySubmissionStatus.WITHDRAWN
    default:
      return DirectorateOfEqualitySubmissionStatus.UNKNOWN
  }
}

const mapSalaryDataPeriod = (period?: string | null): Date | undefined =>
  period ? new Date(`${period.slice(0, 10)}T00:00:00Z`) : undefined

const hasPdf = (status: ReportStatusEnum) =>
  status === ReportStatusEnum.APPROVED || status === ReportStatusEnum.SUPERSEDED

const reportDownloadUrl = (
  downloadBaseUrl: string,
  providerId: string,
  file: 'pdf' | 'improvement-plan-pdf',
) =>
  `${downloadBaseUrl}/download/v1/directorate-of-equality/reports/${encodeURIComponent(
    providerId,
  )}/${file}`

const mapSubmissionChannel = (
  channel: ApplicationReportChannelEnum,
): DirectorateOfEqualitySubmissionChannel => {
  switch (channel) {
    case ApplicationReportChannelEnum.ISLAND_IS:
      return DirectorateOfEqualitySubmissionChannel.ISLAND_IS
    case ApplicationReportChannelEnum.SERVICE_PROVIDER:
      return DirectorateOfEqualitySubmissionChannel.SERVICE_PROVIDER
    case ApplicationReportChannelEnum.DIRECTORATE:
      return DirectorateOfEqualitySubmissionChannel.DIRECTORATE
    default:
      return DirectorateOfEqualitySubmissionChannel.UNKNOWN
  }
}

export const mapSubmission = (
  report: ApplicationReportListItemDto,
): Submission | undefined => {
  const type = mapSubmissionType(report.type)
  return type ? mapKnownSubmission(report, type) : undefined
}

const mapKnownSubmission = (
  report: ApplicationReportListItemDto,
  type: DirectorateOfEqualitySubmissionType,
): Submission => ({
  id: report.providerId,
  type,
  status: mapSubmissionStatus(report.status),
  submittedVia: mapSubmissionChannel(report.submittedVia),
  identifier: report.identifier ?? undefined,
  submittedAt: report.submittedAt ?? undefined,
  approvedAt: report.approvedAt ?? undefined,
  validUntil: report.validUntil ?? undefined,
  salaryDataPeriod: mapSalaryDataPeriod(report.salaryDataPeriod),
})

const mapDirection = (
  direction?: Direction | null,
): DirectorateOfEqualityGapDirection =>
  direction === 'FEMALE'
    ? DirectorateOfEqualityGapDirection.FEMALE
    : direction === 'MALE'
    ? DirectorateOfEqualityGapDirection.MALE
    : DirectorateOfEqualityGapDirection.NONE

const mapGender = (
  gender: 'MALE' | 'FEMALE' | 'NEUTRAL',
): DirectorateOfEqualityGender => {
  switch (gender) {
    case 'MALE':
      return DirectorateOfEqualityGender.MALE
    case 'FEMALE':
      return DirectorateOfEqualityGender.FEMALE
    case 'NEUTRAL':
      return DirectorateOfEqualityGender.NEUTRAL
    default:
      return DirectorateOfEqualityGender.UNKNOWN
  }
}

const mapSalaryDataBasis = (
  basis?: SalaryDataBasisEnum | null,
): DirectorateOfEqualitySalaryDataBasis | undefined =>
  basis === SalaryDataBasisEnum.MONTH
    ? DirectorateOfEqualitySalaryDataBasis.MONTH
    : basis === SalaryDataBasisEnum.AVERAGE
    ? DirectorateOfEqualitySalaryDataBasis.AVERAGE
    : undefined

export const mapCompanies = (companies: CompanyReportDto[]): ReportCompany[] =>
  [...companies]
    .sort(
      (a, b) =>
        Number(a.parentCompanyId != null) - Number(b.parentCompanyId != null),
    )
    .map(({ name, nationalId }) => ({ name, nationalId }))

const isIdentifiableFit = (
  fit?: WageGapPooledFitDto | null,
): fit is IdentifiableFit =>
  Boolean(
    fit && fit.xSumSquares > 0 && fit.slope != null && fit.intercept != null,
  )

export const mapAdjustedGap = (
  d: WageGapDecompositionDto,
): AdjustedGap | undefined =>
  d.oskyrtAvailable && d.oskyrtPercent != null
    ? {
        percent: d.oskyrtPercent,
        direction: mapDirection(d.oskyrtDirection),
        benchmarkPercent: d.benchmarkPercent,
        withinBenchmark: d.oskyrtWithinBenchmark ?? undefined,
        outlierCount: d.minimumSetSize,
      }
    : undefined

export const mapRawGap = (d: WageGapDecompositionDto): Gap | undefined =>
  d.rawGapAvailable && d.rawGapPercent != null
    ? { percent: d.rawGapPercent, direction: mapDirection(d.rawGapDirection) }
    : undefined

export const mapMeanHourlyWage = (
  d: WageGapDecompositionDto,
  neutralComparison?: NeutralComparisonDto | null,
): MeanHourlyWage => ({
  // The binding means are null whenever the men vs women gap is blocked (for
  // example men and kynsegin but no women). The comparison's men are the same
  // usable men, so their mean still shows.
  male:
    d.meanHourlyWageMale ?? neutralComparison?.meanHourlyWageMale ?? undefined,
  female: d.meanHourlyWageFemale ?? undefined,
  ...(neutralComparison
    ? {
        neutral: neutralComparison.meanHourlyWageNeutral ?? undefined,
        neutralCount: neutralComparison.counts.neutral,
      }
    : {}),
})

const mapNeutralDirection = (
  direction?: NeutralGapDirectionEnum | null,
): DirectorateOfEqualityNeutralGapDirection =>
  direction === NeutralGapDirectionEnum.NEUTRAL
    ? DirectorateOfEqualityNeutralGapDirection.NEUTRAL
    : direction === NeutralGapDirectionEnum.MALE
    ? DirectorateOfEqualityNeutralGapDirection.MALE
    : DirectorateOfEqualityNeutralGapDirection.NONE

const mapNeutralGap = (
  percent?: number | null,
  direction?: NeutralGapDirectionEnum | null,
): NeutralGap | undefined =>
  percent != null
    ? { percent, direction: mapNeutralDirection(direction) }
    : undefined

const mapNeutralBlocker = (
  blocker: NeutralComparisonBlockerEnum,
): DirectorateOfEqualityNeutralComparisonBlocker =>
  blocker === NeutralComparisonBlockerEnum.EMPTY_MALE_COHORT
    ? DirectorateOfEqualityNeutralComparisonBlocker.EMPTY_MALE_COHORT
    : DirectorateOfEqualityNeutralComparisonBlocker.EMPTY_NEUTRAL_COHORT

// Only the pairwise score caveats. Excluded rows are read off the counts, the
// gap exclusion is the kynsegin headcount, and unknown codes are dropped.
const mapNeutralWarnings = (
  warnings: NeutralComparisonDto['warnings'],
): DirectorateOfEqualityNeutralComparisonWarning[] =>
  warnings.flatMap((warning) =>
    warning === 'NO_SCORE_OVERLAP'
      ? [DirectorateOfEqualityNeutralComparisonWarning.NO_SCORE_OVERLAP]
      : warning === 'NO_SCORE_VARIATION'
      ? [DirectorateOfEqualityNeutralComparisonWarning.NO_SCORE_VARIATION]
      : [],
  )

export const mapNeutralComparison = (
  neutralComparison: NeutralComparisonDto | null | undefined,
  d?: WageGapDecompositionDto,
): NeutralComparison | undefined =>
  neutralComparison
    ? {
        available: neutralComparison.available,
        blockers: neutralComparison.blockers.map(mapNeutralBlocker),
        warnings: mapNeutralWarnings(neutralComparison.warnings),
        rawGap: mapNeutralGap(
          neutralComparison.rawGapPercent,
          neutralComparison.rawGapDirection,
        ),
        adjustedGap: mapNeutralGap(
          neutralComparison.oskyrtPercent,
          neutralComparison.oskyrtDirection,
        ),
        counts: neutralComparison.counts,
        headcount: d?.counts.neutral ?? undefined,
      }
    : undefined

type DistributionSource = {
  chartPoints?: SalaryChartPointDto[] | null
  payDispersionWithoutNeutral?: PayDispersionDto | null
}

type MarkedKind = DirectorateOfEqualityMarkedKind | undefined

// v5: marks for one view. The minimum set is the same in both views, the
// ábendingar come from the view's own dispersion and also apply when the
// binding gap cannot be computed.
const markedKindForView = (
  d: WageGapDecompositionDto,
  dispersion: PayDispersionDto,
): MarkedKind =>
  d.oskyrtWithinBenchmark === false
    ? DirectorateOfEqualityMarkedKind.MINIMUM_SET
    : dispersion.available && dispersion.population === 'ALL_EMPLOYEES'
    ? DirectorateOfEqualityMarkedKind.PAY_DISPERSION
    : undefined

export const mapDistribution = (
  d: WageGapDecompositionDto,
  payDispersion: PayDispersionDto,
  source: DistributionSource = {},
): Distribution | undefined => {
  const { chartPoints } = source
  const fit = d.pooledFit
  const hasFit = isIdentifiableFit(fit)
  const predict = (score: number) =>
    hasFit ? Math.exp(fit.intercept + fit.slope * score) : 0
  const curve = (scores: number[]) => {
    if (!hasFit || scores.length === 0) {
      return {
        expectedLine: [],
        increasePer100PointsPercent: undefined,
        expectedWageAtMeanScore: undefined,
      }
    }
    const from = Math.min(...scores)
    const to = Math.max(...scores)
    return {
      expectedLine: Array.from({ length: CURVE_SAMPLES + 1 }, (_, i) => {
        const score = from + ((to - from) * i) / CURVE_SAMPLES
        return { score, wage: predict(score) }
      }),
      increasePer100PointsPercent: (Math.exp(fit.slope * 100) - 1) * 100,
      expectedWageAtMeanScore:
        fit.xMean != null ? predict(fit.xMean) : undefined,
    }
  }

  if (chartPoints != null) {
    if (chartPoints.length === 0) return undefined

    const minimumSet = new Set(
      d.employees
        .filter((employee) => employee.inMinimumSet)
        .map((employee) => employee.ordinal),
    )
    const dispersionOrdinals = (dispersion: PayDispersionDto) =>
      new Set(dispersion.employees.map((e) => e.employeeOrdinal))
    const withoutNeutral = source.payDispersionWithoutNeutral ?? payDispersion
    const kind = markedKindForView(d, withoutNeutral)
    const kindWithNeutral = markedKindForView(d, payDispersion)
    const ordinals = dispersionOrdinals(withoutNeutral)
    const ordinalsWithNeutral = dispersionOrdinals(payDispersion)
    const isMarked = (
      markedKind: MarkedKind,
      ordinal: number,
      dispersion: Set<number>,
    ) =>
      markedKind === DirectorateOfEqualityMarkedKind.MINIMUM_SET
        ? minimumSet.has(ordinal)
        : markedKind === DirectorateOfEqualityMarkedKind.PAY_DISPERSION
        ? dispersion.has(ordinal)
        : false

    const points = chartPoints.map((point) => ({
      score: point.score,
      wage: point.hourlyWage,
      gender: mapGender(point.gender),
      marked: isMarked(kind, point.ordinal, ordinals),
      markedWithNeutral: isMarked(
        kindWithNeutral,
        point.ordinal,
        ordinalsWithNeutral,
      ),
    }))

    return {
      points,
      markedKind: points.some((point) => point.marked) ? kind : undefined,
      markedKindWithNeutral: points.some((point) => point.markedWithNeutral)
        ? kindWithNeutral
        : undefined,
      // The curve is the men vs women fit: kynsegin are outside its support
      ...curve(
        chartPoints
          .filter((point) => point.gender !== 'NEUTRAL')
          .map((point) => point.score),
      ),
    }
  }

  if (d.employees.length === 0) return undefined

  const markedKind =
    d.oskyrtWithinBenchmark === false
      ? DirectorateOfEqualityMarkedKind.MINIMUM_SET
      : d.oskyrtWithinBenchmark === true &&
        payDispersion.available &&
        payDispersion.population === 'ALL_EMPLOYEES'
      ? DirectorateOfEqualityMarkedKind.PAY_DISPERSION
      : undefined
  const dispersionOrdinals = new Set(
    payDispersion.employees.map((employee) => employee.employeeOrdinal),
  )

  const points = d.employees.map((employee) => {
    const marked =
      markedKind === DirectorateOfEqualityMarkedKind.MINIMUM_SET
        ? employee.inMinimumSet
        : markedKind === DirectorateOfEqualityMarkedKind.PAY_DISPERSION
        ? dispersionOrdinals.has(employee.ordinal)
        : false
    return {
      score: employee.score,
      wage: employee.hourlyWage,
      gender: mapGender(employee.gender),
      marked,
      markedWithNeutral: marked,
    }
  })
  const marked = points.some((point) => point.marked) ? markedKind : undefined

  return {
    points,
    markedKind: marked,
    markedKindWithNeutral: marked,
    ...curve(points.map((point) => point.score)),
  }
}

export const mapEqualityPlan = (
  providerId: string,
  report: ApplicationReportDetailDto,
  downloadBaseUrl: string,
): EqualityPlan => ({
  id: providerId,
  status: mapSubmissionStatus(report.status),
  identifier: report.identifier ?? undefined,
  submittedAt: report.submittedAt ?? undefined,
  approvedAt: report.approvedAt ?? undefined,
  validUntil: report.validUntil ?? undefined,
  companies: mapCompanies(report.companies),
  documentFileName: report.equalityReportContentFilename ?? undefined,
  pdfUrl: hasPdf(report.status)
    ? reportDownloadUrl(downloadBaseUrl, providerId, 'pdf')
    : undefined,
})

export const mapReport = (
  providerId: string,
  report: ApplicationReportDetailDto,
  downloadBaseUrl: string,
): ReportWithContext => {
  const decomposition = report.result?.wageGapDecomposition
  const withPdf = hasPdf(report.status)
  return {
    id: providerId,
    status: mapSubmissionStatus(report.status),
    identifier: report.identifier ?? undefined,
    submittedAt: report.submittedAt ?? undefined,
    approvedAt: report.approvedAt ?? undefined,
    companies: mapCompanies(report.companies),
    salaryDataBasis: mapSalaryDataBasis(report.salaryDataBasis),
    salaryDataPeriod: mapSalaryDataPeriod(report.salaryDataPeriod),
    adjustedGap: decomposition ? mapAdjustedGap(decomposition) : undefined,
    rawGap: decomposition ? mapRawGap(decomposition) : undefined,
    meanHourlyWage: decomposition
      ? mapMeanHourlyWage(decomposition, report.result?.neutralComparison)
      : undefined,
    neutralComparison: mapNeutralComparison(
      report.result?.neutralComparison,
      decomposition,
    ),
    distribution:
      decomposition && report.result
        ? mapDistribution(decomposition, report.result.payDispersion, {
            chartPoints: report.result.chartPoints,
            payDispersionWithoutNeutral:
              report.result.payDispersionWithoutNeutral,
          })
        : undefined,
    pdfUrl: withPdf
      ? reportDownloadUrl(downloadBaseUrl, providerId, 'pdf')
      : undefined,
    improvementPlanPdfUrl:
      withPdf && report.includesImprovementPlan
        ? reportDownloadUrl(downloadBaseUrl, providerId, 'improvement-plan-pdf')
        : undefined,
    includesImprovementPlan: report.includesImprovementPlan,
  }
}

export const mapImprovementPlan = (
  outliers: ReportEmployeeOutlierDto[],
): ImprovementAction[] => {
  const byGroup = new Map<string, ImprovementAction>()
  for (const outlier of outliers) {
    if (!byGroup.has(outlier.groupId)) {
      byGroup.set(outlier.groupId, {
        id: outlier.groupId,
        name: outlier.groupName ?? undefined,
        reason: outlier.reason ?? undefined,
        correctionPlan: outlier.action ?? undefined,
        deadline: outlier.remedyDate ?? undefined,
        responsibleName: outlier.signatureName ?? undefined,
        responsibleTitle: outlier.signatureRole ?? undefined,
      })
    }
  }
  return [...byGroup.values()]
}

export const mapCompany = (
  company: ApplicationCompanyDto,
  serviceProviderApprovedAt?: Date,
): Company => ({
  equalityPlanRequired:
    company.equalityObligationStatus !==
    CompanyObligationStatusEnum.NOT_REQUIRED,
  nextEqualityPlanDeadline: company.nextEqualityReportDueAt ?? undefined,
  equalityPlanOverdue: company.equalityReportOverdue,
  salaryReportRequired:
    company.salaryObligationStatus !== CompanyObligationStatusEnum.NOT_REQUIRED,
  nextSalaryReportDeadline: company.nextSalaryReportDueAt ?? undefined,
  salaryReportOverdue: company.salaryReportOverdue,
  serviceProviderApprovedAt,
})

export const mapApiKey = (
  apiKey: ApiKeyDto | PartnerClientKeyDto,
  type: DirectorateOfEqualityApiKeyType,
): ApiKey => ({
  id: apiKey.id,
  keyId: apiKey.keyId,
  type,
  label: apiKey.label ?? undefined,
  createdAt: apiKey.createdAt,
  createdByName: apiKey.createdByName ?? undefined,
  createdByDirectorate: apiKey.createdVia === ApiKeyOriginEnum.ADMIN,
  expiresAt: apiKey.expiresAt ?? undefined,
  lastUsedAt: apiKey.lastUsedAt ?? undefined,
  revokedAt: apiKey.revokedAt ?? undefined,
})

export const mapServiceProvider = (
  delegation: CompanyPartnerDelegationDto,
): ServiceProvider => ({
  id: delegation.id,
  name: delegation.provider.name,
  nationalId: delegation.provider.nationalId,
  grantedAt: delegation.grantedAt,
  grantedByName: delegation.grantedByName ?? undefined,
})

export const mapAvailableServiceProviders = (
  providers: PartnerProviderDto[],
  delegations: CompanyPartnerDelegationDto[],
): AvailableServiceProvider[] => {
  const granted = new Set(delegations.map(({ provider }) => provider.id))
  return providers
    .filter((provider) => !granted.has(provider.id))
    .map(({ id, name, nationalId }) => ({ id, name, nationalId }))
}

const APPLICATION_STATUS: Record<
  PartnerClientApplicationStatusEnum,
  DirectorateOfEqualityServiceProviderApplicationStatus
> = {
  PENDING: DirectorateOfEqualityServiceProviderApplicationStatus.PENDING,
  APPROVED: DirectorateOfEqualityServiceProviderApplicationStatus.APPROVED,
  REJECTED: DirectorateOfEqualityServiceProviderApplicationStatus.REJECTED,
}

export const mapServiceProviderApplication = (
  application: PartnerClientApplicationApplicantDto,
): ServiceProviderApplication => ({
  id: application.id,
  name: application.name,
  payrollSystemName: application.payrollSystemName,
  contactEmail: application.contactEmail ?? null,
  status: APPLICATION_STATUS[application.status],
  createdAt: application.createdAt,
  submittedByName: application.submittedByName ?? null,
  decidedAt: application.decidedAt ?? null,
  rejectionReason: application.rejectionReason ?? null,
})
