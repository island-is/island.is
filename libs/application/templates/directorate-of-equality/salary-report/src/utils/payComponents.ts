import type { BenefitsBreakdownDto } from '@island.is/clients/directorate-of-equality'
import type { ReportEmployeeDto } from './types'

export type PayComponentGenderBreakdown = {
  averageBonusSalary: number
  averageAdditionalSalary: number
  averageTotal: number
  count: number
}

export type PayComponentsBreakdown = {
  male: PayComponentGenderBreakdown
  female: PayComponentGenderBreakdown
  // Kynsegin, calculation v5 "Með kynsegin" view only. Absent otherwise: v4
  // folds them into `female`, and "Karlar og konur" leaves them out.
  neutral?: PayComponentGenderBreakdown | null
  overall: PayComponentGenderBreakdown
  bonusWageGapPercent: number | null
  additionalWageGapPercent: number | null
  totalWageGapPercent: number | null
}

const emptyBreakdown: PayComponentGenderBreakdown = {
  averageBonusSalary: 0,
  averageAdditionalSalary: 0,
  averageTotal: 0,
  count: 0,
}

const round = (value: number, precision = 0): number => {
  const factor = 10 ** precision
  return Math.round(value * factor) / factor
}

const average = (
  employees: ReportEmployeeDto[],
  selector: (employee: ReportEmployeeDto) => number | null | undefined,
): number =>
  employees.length === 0
    ? 0
    : round(
        employees.reduce(
          (sum, employee) => sum + (selector(employee) ?? 0),
          0,
        ) / employees.length,
      )

const breakdownFor = (
  employees: ReportEmployeeDto[],
): PayComponentGenderBreakdown => {
  if (employees.length === 0) return { ...emptyBreakdown }

  const averageBonusSalary = average(employees, (employee) =>
    Number(employee.bonusSalary ?? 0),
  )
  const averageAdditionalSalary = average(employees, (employee) =>
    Number(employee.additionalSalary ?? 0),
  )

  return {
    averageBonusSalary,
    averageAdditionalSalary,
    averageTotal: average(
      employees,
      (employee) =>
        Number(employee.bonusSalary ?? 0) +
        Number(employee.additionalSalary ?? 0),
    ),
    count: employees.length,
  }
}

const wageGapPercent = (
  maleAverage: number,
  femaleAverage: number,
): number | null =>
  maleAverage === 0
    ? null
    : round(((maleAverage - femaleAverage) / maleAverage) * 100, 1)

/**
 * Calculation v5: DMR's own split, averaged over every row (these are amounts,
 * so a non-positive tímakaup does not exclude anyone). The gaps are men vs
 * women in both views; only the kynsegin group and the Samtals row switch.
 */
export const fromBenefitsBreakdown = (
  breakdown: BenefitsBreakdownDto,
  withNeutral: boolean,
): PayComponentsBreakdown => ({
  male: breakdown.male,
  female: breakdown.female,
  neutral: withNeutral ? breakdown.neutral ?? null : null,
  overall: withNeutral
    ? breakdown.overall
    : breakdown.overallWithoutNeutral ?? breakdown.overall,
  bonusWageGapPercent: breakdown.bonusWageGapPercent ?? null,
  additionalWageGapPercent: breakdown.additionalWageGapPercent ?? null,
  totalWageGapPercent: breakdown.totalWageGapPercent ?? null,
})

/**
 * Previews stored before calculation v5 carry no benefitsBreakdown, so the
 * review states still derive one from the stored employee list. Kynsegin are
 * counted with women here, as v4 counted them everywhere.
 */
export const buildPayComponentsBreakdown = (
  employees: ReportEmployeeDto[],
): PayComponentsBreakdown => {
  const men = employees.filter((employee) => employee.gender === 'MALE')
  const womenAndNeutral = employees.filter(
    (employee) => employee.gender !== 'MALE',
  )

  const male = breakdownFor(men)
  const female = breakdownFor(womenAndNeutral)
  const overall = breakdownFor(employees)

  return {
    male,
    female,
    overall,
    bonusWageGapPercent:
      male.count === 0 || female.count === 0
        ? null
        : wageGapPercent(male.averageBonusSalary, female.averageBonusSalary),
    additionalWageGapPercent:
      male.count === 0 || female.count === 0
        ? null
        : wageGapPercent(
            male.averageAdditionalSalary,
            female.averageAdditionalSalary,
          ),
    totalWageGapPercent:
      male.count === 0 || female.count === 0
        ? null
        : wageGapPercent(male.averageTotal, female.averageTotal),
  }
}

export const hasNoPayComponents = (data: PayComponentsBreakdown): boolean =>
  data.overall.averageTotal === 0 && data.overall.count > 0
