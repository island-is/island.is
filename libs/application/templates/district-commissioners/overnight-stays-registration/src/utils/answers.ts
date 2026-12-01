import { FormValue } from '@island.is/application/types'
import { getValueViaPath } from '@island.is/application/core'

/** Returns whether the applicant selected that there were no overnight stays. */
export const hasNoOvernightStays = (answers: FormValue): boolean =>
  (getValueViaPath<string[]>(answers, 'noOvernightStays') ?? []).includes(
    'true',
  )

/** Returns whether the applicant has an active advertisement for the lodging. */
export const hasActiveAdvertisement = (answers: FormValue): boolean => {
  const noActiveAdvertisement = getValueViaPath<boolean | string[]>(
    answers,
    'noActiveAdvertisement',
  )

  return !(
    noActiveAdvertisement === true ||
    (Array.isArray(noActiveAdvertisement) &&
      noActiveAdvertisement.includes('true'))
  )
}

/**
 * Returns the URL up to its query string or fragment, so only the page itself
 * is kept. Tracking and search parameters make links long, and Sýslumenn limit
 * the length of the URLs they store.
 */
export const stripUrlParameters = (value: string): string =>
  value.trim().split(/[?#]/)[0]

/**
 * Returns the advertisement URLs from current or legacy answers, without query
 * string or fragment, skipping empty ones and duplicates that differed only in
 * their parameters.
 */
export const getAdvertisementUrls = (answers: FormValue): string[] => {
  const advertisements = getValueViaPath<Array<{ url?: string }>>(
    answers,
    'advertisements',
  )
  const urls = Array.isArray(advertisements)
    ? advertisements.map((advertisement) => advertisement?.url ?? '')
    : getValueViaPath<string[]>(answers, 'advertisementUrls') ?? []

  return [
    ...new Set(urls.map(stripUrlParameters).filter((url) => url.length > 0)),
  ]
}
