import type { ConfigType } from '@island.is/nest/config'
import { XRoadConfig } from '@island.is/nest/config'

import { Configuration, UnemploymentApplicationApi } from '../../gen/fetch'
import { VmstUnemploymentClientConfig } from './vmstUnemploymentClient.config'
import { VmstUnemploymentClientService } from './vmstUnemploymentClient.service'

const basePath = 'http://vmst.test'

const clientConfig: ConfigType<typeof VmstUnemploymentClientConfig> = {
  xRoadServicePath: 'IS-DEV/GOV/10003/VMST-Protected/XRoadDev-v1',
  fetch: { timeout: 35000 },
  username: 'user',
  password: 'pass',
  isConfigured: true,
}

const xroadConfig: ConfigType<typeof XRoadConfig> = {
  xRoadBasePath: 'http://localhost:8081',
  xRoadClient: 'IS-DEV/GOV/10000/island-is-client',
  isConfigured: true,
}

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

describe('VmstUnemploymentClientService', () => {
  describe('createSameMonthApplicationNotification', () => {
    let service: VmstUnemploymentClientService
    let fetchApi: jest.MockedFunction<typeof fetch>

    beforeEach(() => {
      service = new VmstUnemploymentClientService(clientConfig, xroadConfig)
      fetchApi = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
      jest
        .spyOn(service, 'createApiClient')
        .mockResolvedValue(
          new UnemploymentApplicationApi(
            new Configuration({ basePath, fetchApi }),
          ),
        )
    })

    it('posts the applicantId to the same-month notification endpoint', async () => {
      fetchApi.mockResolvedValue(jsonResponse(200, { success: true }))

      const result = await service.createSameMonthApplicationNotification(
        'applicant-guid',
      )

      expect(result).toEqual({ success: true, errorMessage: undefined })
      expect(fetchApi).toHaveBeenCalledTimes(1)
      const [url, init] = fetchApi.mock.calls[0]
      expect(url).toBe(
        `${basePath}/api/UnemploymentApplication/samemonthnotification`,
      )
      expect(init?.method).toBe('POST')
      expect(JSON.parse(String(init?.body))).toEqual({
        applicantId: 'applicant-guid',
      })
    })

    it('rejects when VMST returns an HTTP error', async () => {
      fetchApi.mockResolvedValue(
        jsonResponse(500, { success: false, errorMessage: 'error' }),
      )

      const error = await service
        .createSameMonthApplicationNotification('applicant-guid')
        .then(
          () => undefined,
          (e: unknown) => e,
        )

      expect(error).toBeInstanceOf(Response)
      expect(error instanceof Response && error.status).toBe(500)
    })
  })
})
