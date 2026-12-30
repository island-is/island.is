import { registerEnumType } from '@nestjs/graphql'

export enum DirectorateOfEqualitySubmissionType {
  EQUALITY_PLAN = 'EQUALITY_PLAN',
  SALARY_REPORT = 'SALARY_REPORT',
}

export enum DirectorateOfEqualitySubmissionStatus {
  IN_REVIEW = 'IN_REVIEW',
  POSTPONED = 'POSTPONED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUPERSEDED = 'SUPERSEDED',
  WITHDRAWN = 'WITHDRAWN',
  UNKNOWN = 'UNKNOWN',
}

export enum DirectorateOfEqualitySubmissionChannel {
  ISLAND_IS = 'ISLAND_IS',
  SERVICE_PROVIDER = 'SERVICE_PROVIDER',
  DIRECTORATE = 'DIRECTORATE',
  UNKNOWN = 'UNKNOWN',
}

export enum DirectorateOfEqualityServiceProviderApplicationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

registerEnumType(DirectorateOfEqualityServiceProviderApplicationStatus, {
  name: 'DirectorateOfEqualityServiceProviderApplicationStatus',
})

registerEnumType(DirectorateOfEqualitySubmissionType, {
  name: 'DirectorateOfEqualitySubmissionType',
})
registerEnumType(DirectorateOfEqualitySubmissionStatus, {
  name: 'DirectorateOfEqualitySubmissionStatus',
  description:
    'POSTPONED: a salary report filed without the improvement plan it requires',
})
registerEnumType(DirectorateOfEqualitySubmissionChannel, {
  name: 'DirectorateOfEqualitySubmissionChannel',
})

export enum DirectorateOfEqualityGapDirection {
  FEMALE = 'FEMALE',
  MALE = 'MALE',
  NONE = 'NONE',
}

export enum DirectorateOfEqualityNeutralGapDirection {
  NEUTRAL = 'NEUTRAL',
  MALE = 'MALE',
  NONE = 'NONE',
}

export enum DirectorateOfEqualityNeutralComparisonBlocker {
  EMPTY_MALE_COHORT = 'EMPTY_MALE_COHORT',
  EMPTY_NEUTRAL_COHORT = 'EMPTY_NEUTRAL_COHORT',
}

export enum DirectorateOfEqualityNeutralComparisonWarning {
  NO_SCORE_OVERLAP = 'NO_SCORE_OVERLAP',
  NO_SCORE_VARIATION = 'NO_SCORE_VARIATION',
}

export enum DirectorateOfEqualityGender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  NEUTRAL = 'NEUTRAL',
  UNKNOWN = 'UNKNOWN',
}

export enum DirectorateOfEqualityMarkedKind {
  MINIMUM_SET = 'MINIMUM_SET',
  PAY_DISPERSION = 'PAY_DISPERSION',
}

export enum DirectorateOfEqualitySalaryDataBasis {
  MONTH = 'MONTH',
  AVERAGE = 'AVERAGE',
}

registerEnumType(DirectorateOfEqualityGapDirection, {
  name: 'DirectorateOfEqualityGapDirection',
  description: 'Which gender the gap is unfavourable to',
})
registerEnumType(DirectorateOfEqualityNeutralGapDirection, {
  name: 'DirectorateOfEqualityNeutralGapDirection',
  description:
    'Which group the men vs kynsegin gap is unfavourable to: NEUTRAL (kynsegin), MALE, or NONE',
})
registerEnumType(DirectorateOfEqualityNeutralComparisonBlocker, {
  name: 'DirectorateOfEqualityNeutralComparisonBlocker',
  description: 'Why the men vs kynsegin comparison cannot be computed',
})
registerEnumType(DirectorateOfEqualityNeutralComparisonWarning, {
  name: 'DirectorateOfEqualityNeutralComparisonWarning',
  description:
    'Caveats on a computed men vs kynsegin comparison: NO_SCORE_OVERLAP (the two groups do not share job evaluation scores), NO_SCORE_VARIATION (every score is the same)',
})
registerEnumType(DirectorateOfEqualityGender, {
  name: 'DirectorateOfEqualityGender',
})
registerEnumType(DirectorateOfEqualityMarkedKind, {
  name: 'DirectorateOfEqualityMarkedKind',
  description:
    'Why points are marked: MINIMUM_SET when the adjusted gap is above the benchmark (fewest employees to correct), PAY_DISPERSION when within it (pay far from the expected wage)',
})
registerEnumType(DirectorateOfEqualitySalaryDataBasis, {
  name: 'DirectorateOfEqualitySalaryDataBasis',
  description:
    'MONTH: one payroll month (see salaryDataPeriod); AVERAGE: a twelve-month average',
})

export enum DirectorateOfEqualityApiKeyType {
  COMPANY = 'COMPANY',
  SERVICE_PROVIDER = 'SERVICE_PROVIDER',
}

registerEnumType(DirectorateOfEqualityApiKeyType, {
  name: 'DirectorateOfEqualityApiKeyType',
  description:
    "COMPANY: the company's own key; SERVICE_PROVIDER: a key the company holds as an approved service provider",
})
