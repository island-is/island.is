import { createCurrentUser } from '@island.is/testing/fixtures'
import { Configuration, EinstaklingarApi, IslandIsApi } from '../../gen/fetch'
import { exportedApis } from './apiConfig'
import { NationalRegistryV3ApplicationsClientService } from './nationalRegistryV3Applications.service'

const einstaklingarApiProvider = exportedApis.find(
  (api) => api.provide === EinstaklingarApi,
)

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

describe('NationalRegistryV3ApplicationsClientService', () => {
  const user = createCurrentUser()
  let fetchApi: jest.Mock<Promise<Response>, [RequestInfo, RequestInit?]>
  let service: NationalRegistryV3ApplicationsClientService

  beforeEach(() => {
    fetchApi = jest.fn()
    // Use the real EinstaklingarApi factory so the 204 -> null middleware is exercised
    const einstaklingarApi = einstaklingarApiProvider?.useFactory(
      new Configuration({ fetchApi, basePath: 'http://localhost' }),
    ) as EinstaklingarApi
    service = new NationalRegistryV3ApplicationsClientService(
      {} as IslandIsApi,
      einstaklingarApi,
    )
  })

  describe('getCohabitationInfo', () => {
    it('returns null when the national registry responds with 204 No Content', async () => {
      fetchApi.mockResolvedValue(new Response(null, { status: 204 }))

      await expect(
        service.getCohabitationInfo(user.nationalId, user),
      ).resolves.toBeNull()
      expect(fetchApi).toHaveBeenCalledTimes(1)
      expect(String(fetchApi.mock.calls[0][0])).toContain(
        `/Einstaklingar/${user.nationalId}/hjuskapur`,
      )
    })

    it('returns null when there is neither a cohabitation nor a marriage', async () => {
      fetchApi.mockResolvedValue(jsonResponse({}))

      await expect(
        service.getCohabitationInfo(user.nationalId, user),
      ).resolves.toBeNull()
    })

    it('maps a cohabitation', async () => {
      fetchApi.mockResolvedValue(
        jsonResponse({
          sambud: {
            sambud: true,
            kennitalaMaka: '0101302399',
            nafnMaka: 'Gervimaður Útlönd',
            sambudTexti: 'Í sambúð',
          },
          hjuskapur: { hjuskaparKodi: '3' },
        }),
      )

      await expect(
        service.getCohabitationInfo(user.nationalId, user),
      ).resolves.toEqual({
        cohabitationCode: '3',
        cohabitationCodeDescription: 'Í sambúð',
        spouseName: 'Gervimaður Útlönd',
        spouseNationalId: '0101302399',
        lastModified: null,
      })
    })

    it('maps a marriage', async () => {
      fetchApi.mockResolvedValue(
        jsonResponse({
          hjuskapur: {
            kennitalaMaka: '0101302399',
            nafnMaka: 'Gervimaður Útlönd',
            hjuskaparKodi: '3',
            hjuskaparTexti: 'Gift(ur)',
          },
        }),
      )

      await expect(
        service.getCohabitationInfo(user.nationalId, user),
      ).resolves.toEqual({
        cohabitationCode: '3',
        cohabitationCodeDescription: 'Gift(ur)',
        spouseName: 'Gervimaður Útlönd',
        spouseNationalId: '0101302399',
        lastModified: null,
      })
    })

    it('still throws when the national registry fails', async () => {
      fetchApi.mockResolvedValue(new Response('error', { status: 500 }))

      await expect(
        service.getCohabitationInfo(user.nationalId, user),
      ).rejects.toBeDefined()
    })
  })
})
