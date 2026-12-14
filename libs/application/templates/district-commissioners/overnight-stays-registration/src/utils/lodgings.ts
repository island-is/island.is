import { ExternalData, FormValue } from '@island.is/application/types'
import { getValueViaPath } from '@island.is/application/core'
import { HomeLodging, HomeLodgingYear } from '../lib/types'

/** Returns the home lodgings supplied by the external data provider. */
export const getHomeLodgings = (externalData: ExternalData): HomeLodging[] =>
  getValueViaPath<HomeLodging[]>(externalData, 'homeLodgings.data') ?? []

/** Returns the lodging's entry for the given year, if it must report for it. */
export const getHomeLodgingYear = (
  lodging: HomeLodging,
  year: number,
): HomeLodgingYear | undefined =>
  lodging.years.find((item) => item.year === year)

/**
 * Returns every year at least one lodging must report for, newest first. A
 * year is fully returned when every lodging listing it has been returned.
 */
export const getReportingYears = (
  lodgings: HomeLodging[],
): Array<{ year: number; allReturned: boolean }> => {
  const years = new Map<number, boolean>()

  for (const lodging of lodgings) {
    for (const { year, returned } of lodging.years) {
      years.set(year, (years.get(year) ?? true) && returned)
    }
  }

  return [...years.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, allReturned]) => ({ year, allReturned }))
}

/** Returns the lodgings that must report for the given year. */
export const getHomeLodgingsForYear = (
  lodgings: HomeLodging[],
  year: number,
): Array<{ lodging: HomeLodging; returned: boolean }> =>
  lodgings.flatMap((lodging) => {
    const entry = getHomeLodgingYear(lodging, year)
    return entry ? [{ lodging, returned: entry.returned }] : []
  })

/** Finds the selected lodging if it must report for the selected year. */
export const getSelectedHomeLodging = (
  answers: FormValue,
  externalData: ExternalData,
): HomeLodging | undefined => {
  const selectedId = getValueViaPath<string>(answers, 'homeLodgingId')
  const year = Number(getValueViaPath<string>(answers, 'year'))
  const lodging = getHomeLodgings(externalData).find(
    (item) => item.id === selectedId,
  )

  return lodging && getHomeLodgingYear(lodging, year) ? lodging : undefined
}
