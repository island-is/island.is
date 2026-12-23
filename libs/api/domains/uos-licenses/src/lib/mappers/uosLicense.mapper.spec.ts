import type { License } from '@island.is/clients/uos-licenses'
import { LocaleEnum } from '@island.is/nest/graphql'
import { getUosLicenseStatus, mapUosLicense } from './uosLicense.mapper'
import { UosLicenseKind, UosLicenseStatus } from '../models/enums'

const registration: License = {
  license_uid: 'SKR-2262-NRM',
  area_text_is: null,
  title_is: 'Skráning: Niðurrif mannvirkja',
  title_en: null,
  offshore: false,
  licensee: ['HEF veitur ehf.'],
  social_security_number: '1234567890',
  type_is: ['Skráning'],
  type_en: null,
  category_is: ['Niðurrif mannvirkja'],
  category_en: null,
  issue_date: new Date('2026-11-02'),
  in_effect: true,
  simplified_category_is: 'Niðurrif mannvirkja',
  simplified_category_en: null,
  modified_on: new Date('2026-11-16T11:58:10Z'),
  issuer: 'Umhverfis- og orkustofnun',
  effective_date: new Date('2026-11-01'),
  expiration_date: null,
  license_url: null,
}

const researchLicense: License = {
  ...registration,
  license_uid: 'UOS-2026-L042-01',
  area_text_is: 'Austurland',
  title_is: 'Rannsóknarleyfi á jarðhita á Borgarfirði eystri',
  title_en: 'Geothermal research license in Borgarfjörður eystri',
  type_is: ['Rannsóknarleyfi'],
  type_en: ['Research License'],
  in_effect: false,
}

describe('mapUosLicense', () => {
  it('maps a registration', () => {
    const result = mapUosLicense(registration)
    expect(result).toMatchObject({
      id: 'SKR-2262-NRM',
      kind: UosLicenseKind.REGISTRATION,
      status: UosLicenseStatus.IN_EFFECT,
      title: 'Skráning: Niðurrif mannvirkja',
      type: 'Skráning',
      licensees: ['HEF veitur ehf.'],
      area: undefined,
      issuer: 'Umhverfis- og orkustofnun',
      validFrom: new Date('2026-11-01'),
      validTo: undefined,
      documentUrl: undefined,
    })
  })

  it('maps the license PDF url', () => {
    const url =
      'https://vefskrar.orkustofnun.is/utgefin-leyfi/2024/Starfsleyfi-UST-2024-L020-01.pdf'
    expect(
      mapUosLicense({ ...researchLicense, license_url: url })?.documentUrl,
    ).toBe(url)
  })

  it('drops license urls that are not https', () => {
    for (const url of [
      'javascript:alert(1)',
      'http://vefskrar.orkustofnun.is/a.pdf',
      'not a url',
    ]) {
      expect(
        mapUosLicense({ ...researchLicense, license_url: url })?.documentUrl,
      ).toBeUndefined()
    }
  })

  it('marks a license with a past expiration date as expired', () => {
    const result = mapUosLicense({
      ...researchLicense,
      in_effect: true,
      expiration_date: new Date('2020-01-01'),
    })
    expect(result?.status).toBe(UosLicenseStatus.EXPIRED)
    expect(result?.validTo).toEqual(new Date('2020-01-01'))
  })

  it('maps other types as licenses and in_effect=false as not in effect', () => {
    const result = mapUosLicense(researchLicense)
    expect(result?.kind).toBe(UosLicenseKind.LICENSE)
    expect(result?.status).toBe(UosLicenseStatus.NOT_IN_EFFECT)
  })

  it('maps supervised activity without a license as a registration', () => {
    const result = mapUosLicense({
      ...researchLicense,
      type_is: ['Eftirlitsskylt án leyfis'],
    })
    expect(result?.kind).toBe(UosLicenseKind.REGISTRATION)
  })

  it('uses English values when present', () => {
    const result = mapUosLicense(researchLicense, LocaleEnum.En)
    expect(result?.title).toBe(
      'Geothermal research license in Borgarfjörður eystri',
    )
    expect(result?.type).toBe('Research License')
  })

  it('falls back to Icelandic when English is missing', () => {
    const result = mapUosLicense(registration, LocaleEnum.En)
    expect(result?.title).toBe('Skráning: Niðurrif mannvirkja')
    expect(result?.type).toBe('Skráning')
  })

  it('drops records without a license number', () => {
    expect(
      mapUosLicense({ ...registration, license_uid: undefined }),
    ).toBeNull()
  })
})

describe('getUosLicenseStatus', () => {
  const now = new Date('2026-12-08T12:00:00Z')
  const inDays = (days: number) =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000)

  it('is in effect without a valid-to date', () => {
    expect(getUosLicenseStatus(true, undefined, now)).toBe(
      UosLicenseStatus.IN_EFFECT,
    )
  })

  it('is in effect when valid-to is more than 60 days away', () => {
    expect(getUosLicenseStatus(true, inDays(61), now)).toBe(
      UosLicenseStatus.IN_EFFECT,
    )
  })

  it('is expiring when valid-to is within 60 days', () => {
    expect(getUosLicenseStatus(true, inDays(60), now)).toBe(
      UosLicenseStatus.EXPIRING,
    )
  })

  it('is expired when valid-to has passed, even if flagged in effect', () => {
    expect(getUosLicenseStatus(true, inDays(-1), now)).toBe(
      UosLicenseStatus.EXPIRED,
    )
  })

  it('is not in effect when UOS says so and valid-to has not passed', () => {
    expect(getUosLicenseStatus(false, undefined, now)).toBe(
      UosLicenseStatus.NOT_IN_EFFECT,
    )
    expect(getUosLicenseStatus(false, inDays(30), now)).toBe(
      UosLicenseStatus.NOT_IN_EFFECT,
    )
  })
})
