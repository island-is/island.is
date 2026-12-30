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
    // Set dir explicitly so the text doesn't inherit rtl from an ancestor
    dir: RTL_LANGUAGES.includes(textLanguage)
      ? ('rtl' as const)
      : ('ltr' as const),
  }
}
