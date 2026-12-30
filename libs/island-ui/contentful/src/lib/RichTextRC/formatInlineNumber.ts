const ICELANDIC_LOCALE = 'is-IS'

// Browsers such as Chrome don't ship number formatting data for 'is-IS' and silently fall back to 'en-US',
// which would differ from the server rendered value (hydration mismatch).
// German uses the same separators as Icelandic (1.234,56) and is supported everywhere.
const ICELANDIC_SEPARATORS_LOCALE = 'de-DE'
const ENGLISH_SEPARATORS_LOCALE = 'en-GB'

/**
 * Formats the value of an inline embedded "inlineNumber" entry.
 * Icelandic pages get Icelandic separators (1.234,56) and other locales get English separators (1,234.56).
 * No prefix or postfix is added, the surrounding text is responsible for that (e.g. "%").
 */
export const formatInlineNumber = (value: number, locale?: string) => {
  const formatLocale =
    !locale || locale === ICELANDIC_LOCALE
      ? ICELANDIC_SEPARATORS_LOCALE
      : ENGLISH_SEPARATORS_LOCALE

  return new Intl.NumberFormat(formatLocale, {
    maximumFractionDigits: 2,
  }).format(value)
}
