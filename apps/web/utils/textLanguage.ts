// Languages that are written from right to left
const RTL_LANGUAGES = ['ar', 'fa', 'he', 'ur']

/**
 * Returns the `lang` and `dir` attributes for text written in a language
 * other than the page's. Returns no attributes when no language is set.
 */
export const getTextLanguageAttributes = (textLanguage?: string | null) => {
  if (!textLanguage) {
    return {}
  }
  return {
    lang: textLanguage,
    dir: RTL_LANGUAGES.includes(textLanguage) ? ('rtl' as const) : undefined,
  }
}
