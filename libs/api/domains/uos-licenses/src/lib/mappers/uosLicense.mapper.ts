import type { License } from '@island.is/clients/uos-licenses'
import { LocaleEnum } from '@island.is/nest/graphql'
import { UosLicense } from '../models/uosLicense.model'
import { UosLicenseKind, UosLicenseStatus } from '../models/enums'

/**
 * UOS types shown under Skráningar. "Eftirlitsskylt án leyfis" is supervised
 * activity that needs no license, which UOS treats as a registration.
 */
const REGISTRATION_TYPES = ['Skráning', 'Eftirlitsskylt án leyfis']
export const EXPIRING_THRESHOLD_DAYS = 60
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * A past valid-to date wins over `in_effect`, so stale flags still show as
 * expired. Without a valid-to date we can only say whether it is in effect.
 */
export const getUosLicenseStatus = (
  inEffect: boolean | undefined,
  validTo: Date | null | undefined,
  now: Date = new Date(),
): UosLicenseStatus => {
  if (validTo && validTo.getTime() < now.getTime()) {
    return UosLicenseStatus.EXPIRED
  }
  if (!inEffect) {
    return UosLicenseStatus.NOT_IN_EFFECT
  }
  if (
    validTo &&
    validTo.getTime() - now.getTime() <= EXPIRING_THRESHOLD_DAYS * DAY_MS
  ) {
    return UosLicenseStatus.EXPIRING
  }
  return UosLicenseStatus.IN_EFFECT
}

/** Only allow https links, since the URL is rendered as a link in my-pages. */
const toSafeUrl = (value?: string | null): string | undefined => {
  if (!value) {
    return undefined
  }
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

const join = (values?: Array<string> | null): string | undefined =>
  values?.length ? values.join(', ') : undefined

/** English values are often missing at UOS, so fall back to Icelandic. */
const localize = <T>(locale: LocaleEnum, is: T, en: T): T =>
  locale === LocaleEnum.En ? en ?? is : is

export const mapUosLicense = (
  license: License,
  locale: LocaleEnum = LocaleEnum.Is,
): UosLicense | null => {
  if (!license.license_uid) {
    return null
  }

  return {
    id: license.license_uid,
    kind: license.type_is?.some((type) => REGISTRATION_TYPES.includes(type))
      ? UosLicenseKind.REGISTRATION
      : UosLicenseKind.LICENSE,
    status: getUosLicenseStatus(license.in_effect, license.expiration_date),
    title: localize(locale, license.title_is, license.title_en) ?? undefined,
    type: localize(locale, join(license.type_is), join(license.type_en)),
    category: localize(
      locale,
      join(license.category_is),
      join(license.category_en),
    ),
    field:
      localize(
        locale,
        license.simplified_category_is,
        license.simplified_category_en,
      ) ?? undefined,
    area: license.area_text_is ?? undefined,
    offshore: license.offshore ?? false,
    licensees: license.licensee ?? [],
    issuer: license.issuer ?? undefined,
    issuedDate: license.issue_date ?? undefined,
    validFrom: license.effective_date ?? undefined,
    validTo: license.expiration_date ?? undefined,
    documentUrl: toSafeUrl(license.license_url),
    lastModified: license.modified_on ?? undefined,
  }
}
