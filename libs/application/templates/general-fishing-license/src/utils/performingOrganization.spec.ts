import {
  Application,
  InstitutionNationalIds,
} from '@island.is/application/types'
import { getPerformingOrganizationId } from './performingOrganization'

const createApplication = (externalData: Application['externalData']) =>
  ({ externalData } as Application)

const withCatalog = (performingOrgID?: string) =>
  createApplication({
    feeInfoProvider: {
      status: 'success',
      date: new Date(),
      data: [{ performingOrgID }],
    },
  })

describe('getPerformingOrganizationId', () => {
  it('keeps Fiskistofa for an application that fetched its catalog', () => {
    expect(
      getPerformingOrganizationId(
        withCatalog(InstitutionNationalIds.FISKISTOFA),
      ),
    ).toBe(InstitutionNationalIds.FISKISTOFA)
  })

  it('uses Stofnun atvinnuveganna for an application that fetched its catalog', () => {
    expect(
      getPerformingOrganizationId(
        withCatalog(InstitutionNationalIds.STOFNUN_ATVINNUVEGANNA),
      ),
    ).toBe(InstitutionNationalIds.STOFNUN_ATVINNUVEGANNA)
  })

  it.each([
    ['has no catalog', createApplication({})],
    [
      'has a failed catalog',
      createApplication({
        feeInfoProvider: {
          status: 'failure',
          date: new Date(),
          reason: 'failed',
          data: {},
        },
      }),
    ],
    [
      'has an empty catalog',
      createApplication({
        feeInfoProvider: { status: 'success', date: new Date(), data: [] },
      }),
    ],
    ['has an unknown organisation', withCatalog('0000000000')],
  ])('falls back to Fiskistofa when the application %s', (_, application) => {
    expect(getPerformingOrganizationId(application)).toBe(
      InstitutionNationalIds.FISKISTOFA,
    )
  })
})
