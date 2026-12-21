/**
 * UOS dates are date-only values, serialized as midnight UTC. Build a local
 * date from the calendar day so the browser timezone cannot shift it.
 */
export const toCalendarDate = (date: string): Date => {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number)
  return new Date(year, month - 1, day)
}
