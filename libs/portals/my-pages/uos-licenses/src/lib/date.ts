/**
 * UOS dates are date-only values, serialized as midnight UTC. They are
 * formatted from the calendar day itself (in UTC) so the browser timezone can
 * never shift or skip the day.
 */
export const formatCalendarDate = (
  date: string,
  locale: string,
  style: 'short' | 'long' = 'short',
): string => {
  const calendarDay = date.slice(0, 10)

  if (style === 'short') {
    const [year, month, day] = calendarDay.split('-')
    return `${day}.${month}.${year}`
  }

  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${calendarDay}T00:00:00.000Z`))
}
