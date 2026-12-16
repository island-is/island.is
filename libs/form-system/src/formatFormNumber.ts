export const formatFormNumber = (
  value: number,
  locale: string,
  options?: Pick<Intl.NumberFormatOptions, 'useGrouping'>,
): string => {
  // Extra precision can expose binary rounding artifacts in the Intl polyfill.
  const significantDigits = value
    .toString()
    .split('e', 1)[0]
    .replace(/\D/g, '')
    .replace(/^0+|0+$/g, '').length

  return value.toLocaleString(locale, {
    ...options,
    maximumSignificantDigits: Math.max(1, significantDigits),
  })
}
