import type { License } from '@island.is/clients/uos-licenses'
import { LocaleEnum } from '@island.is/nest/graphql'
import { UosLicense } from '../models/uosLicense.model'
import { UosLicenseKind, UosLicenseStatus } from '../models/enums'

const REGISTRATION_TYPE = 'Skráning'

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
    kind: license.type_is?.includes(REGISTRATION_TYPE)
      ? UosLicenseKind.REGISTRATION
      : UosLicenseKind.LICENSE,
    status: license.in_effect
      ? UosLicenseStatus.IN_EFFECT
      : UosLicenseStatus.NOT_IN_EFFECT,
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
    issuedDate: license.issue_date ?? undefined,
    lastModified: license.modified_on ?? undefined,
  }
}
