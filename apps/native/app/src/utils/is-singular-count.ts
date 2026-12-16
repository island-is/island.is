// Hermes ships no Intl.PluralRules and the app has no polyfill for it, so ICU
// `plural` syntax silently falls back to the raw pattern. Pick the form by
// hand instead: Icelandic takes the singular for numbers ending in 1 except
// 11 (1, 21, 31 ...), English only for exactly 1.
export const isSingularCount = (count: number, locale: string): boolean => {
  if (locale.startsWith('is')) {
    return count % 10 === 1 && count % 100 !== 11
  }
  return count === 1
}
