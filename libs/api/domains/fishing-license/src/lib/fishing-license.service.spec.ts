import type { User } from '@island.is/auth-nest-tools'
import type { Logger } from '@island.is/logging'
import type { FeatureFlagService } from '@island.is/nest/feature-flags'
import { Features } from '@island.is/feature-flags'
import type { SkipApi, UtgerdirApi } from '@island.is/clients/fishing-license'
import type {
  SkipApi as SkipApiV2,
  UtgerdirApi as UtgerdirApiV2,
} from '@island.is/clients/fishing-license-v2'

import { FishingLicenseService } from './fishing-license.service'

const user = { nationalId: '0000000000' } as unknown as User

// An api whose `withMiddleware` returns itself, like the generated clients
const createApi = <T extends object>(methods: T) => {
  const api = { ...methods, withMiddleware: jest.fn() }
  api.withMiddleware.mockReturnValue(api)
  return api
}

describe('FishingLicenseService', () => {
  const setup = (isV2Enabled: boolean) => {
    const utgerdirApi = createApi({
      v1UtgerdirKennitalaSkipGet: jest.fn().mockResolvedValue({ skip: [] }),
    })
    const utgerdirApiV2 = createApi({
      v1UtgerdirKennitalaSkipGet: jest.fn().mockResolvedValue({ skip: [] }),
    })
    const shipApi = createApi({
      v1SkipSkipaskrarnumerVeidileyfiGet: jest
        .fn()
        .mockResolvedValue({ veidileyfiIBodi: [] }),
    })
    const shipApiV2 = createApi({
      v1SkipSkipaskrarnumerVeidileyfiGet: jest
        .fn()
        .mockResolvedValue({ veidileyfiIBodi: [] }),
    })
    const featureFlagService = {
      getValue: jest.fn().mockResolvedValue(isV2Enabled),
    }

    const service = new FishingLicenseService(
      shipApi as unknown as SkipApi,
      utgerdirApi as unknown as UtgerdirApi,
      shipApiV2 as unknown as SkipApiV2,
      utgerdirApiV2 as unknown as UtgerdirApiV2,
      featureFlagService as unknown as FeatureFlagService,
      { error: jest.fn() } as unknown as Logger,
    )

    return {
      service,
      utgerdirApi,
      utgerdirApiV2,
      shipApi,
      shipApiV2,
      featureFlagService,
    }
  }

  describe.each([
    { isV2Enabled: false, used: 'v1' },
    { isV2Enabled: true, used: 'v2' },
  ])('when the v2 flag is $isV2Enabled', ({ isV2Enabled, used }) => {
    it(`gets ships from the ${used} client only`, async () => {
      const { service, ...apis } = setup(isV2Enabled)
      const [usedApi, unusedApi] =
        used === 'v2'
          ? [apis.utgerdirApiV2, apis.utgerdirApi]
          : [apis.utgerdirApi, apis.utgerdirApiV2]

      await service.getShips('0000000000', user)

      expect(apis.featureFlagService.getValue).toHaveBeenCalledWith(
        Features.isFishingLicenseV2Enabled,
        false,
        user,
      )
      expect(usedApi.v1UtgerdirKennitalaSkipGet).toHaveBeenCalledWith({
        kennitala: '0000000000',
      })
      expect(unusedApi.v1UtgerdirKennitalaSkipGet).not.toHaveBeenCalled()
    })

    it(`gets fishing licenses from the ${used} client only`, async () => {
      const { service, ...apis } = setup(isV2Enabled)
      const [usedApi, unusedApi] =
        used === 'v2'
          ? [apis.shipApiV2, apis.shipApi]
          : [apis.shipApi, apis.shipApiV2]

      await service.getFishingLicenses(123, user)

      expect(usedApi.v1SkipSkipaskrarnumerVeidileyfiGet).toHaveBeenCalledWith({
        skipaskrarnumer: 123,
      })
      expect(
        unusedApi.v1SkipSkipaskrarnumerVeidileyfiGet,
      ).not.toHaveBeenCalled()
    })
  })
})
