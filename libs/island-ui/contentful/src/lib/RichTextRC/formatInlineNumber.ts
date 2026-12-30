const ICELANDIC_LOCALE = 'is-IS'

/**
 * Formats the value of an inline embedded "inlineNumber" entry.
 * Icelandic pages get Icelandic separators (1.234,56) and other locales get English separators (1,234.56).
 * No prefix or postfix is added, the surrounding text is responsible for that (e.g. "%").
 */
export const formatInlineNumber = (value: number, locale?: string) => {
  const formatLocale =
    !locale || locale === ICELANDIC_LOCALE ? ICELANDIC_LOCALE : 'en-GB'

  return new Intl.NumberFormat(formatLocale, {
    maximumFractionDigits: 2,
  }).format(value)
}
