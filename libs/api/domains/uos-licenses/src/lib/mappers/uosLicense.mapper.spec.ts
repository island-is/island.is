import type { License } from '@island.is/clients/uos-licenses'
import { LocaleEnum } from '@island.is/nest/graphql'
import { mapUosLicense } from './uosLicense.mapper'
import { UosLicenseKind, UosLicenseStatus } from '../models/enums'

const registration: License = {
  license_uid: 'SKR-2262-NRM',
  area_text_is: null,
  title_is: 'Skráning: Niðurrif mannvirkja',
  title_en: null,
  offshore: false,
  licensee: ['HEF veitur ehf.'],
  social_security_number: '4706051110',
  type_is: ['Skráning'],
  type_en: null,
  category_is: ['Niðurrif mannvirkja'],
  category_en: null,
  issue_date: new Date('2026-11-02'),
  in_effect: true,
  simplified_category_is: 'Niðurrif mannvirkja',
  simplified_category_en: null,
  modified_on: new Date('2026-11-16T11:58:10Z'),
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
    })
  })

  it('maps other types as licenses and in_effect=false as not in effect', () => {
    const result = mapUosLicense(researchLicense)
    expect(result?.kind).toBe(UosLicenseKind.LICENSE)
    expect(result?.status).toBe(UosLicenseStatus.NOT_IN_EFFECT)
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
