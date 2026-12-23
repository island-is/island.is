import { addRange } from '@island.is/application/ui-components/annual-multi-range-calendar/utils'
import { OvernightStayDateRange } from '../lib/types'
import { setNewYearsEveNight } from '../utils'

/**
 * Returns the visits after the "night of 31 December" checkbox changes. With
 * a stay start picked in the calendar but not yet finished, ticking the box
 * finishes that stay on 1 January, merged like any other selection; otherwise
 * `setNewYearsEveNight()` extends or adds the night.
 *
 * Kept out of `utils`, which the template API also imports, because it uses
 * the calendar's client code.
 */
export const getVisitsForNewYearsEve = ({
  visits,
  year,
  included,
  pendingStart,
}: {
  visits: OvernightStayDateRange[]
  year: number
  included: boolean
  pendingStart: string | null
}): OvernightStayDateRange[] =>
  included && pendingStart
    ? addRange(visits, { from: pendingStart, to: `${year + 1}-01-01` })
    : setNewYearsEveNight(visits, year, included)
