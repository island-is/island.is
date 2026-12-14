import { Provider } from '@nestjs/common'
import { createEnhancedFetch } from '@island.is/clients/middlewares'
import {
  ConfigType,
  IdsClientConfig,
  LazyDuringDevScope,
  XRoadConfig,
} from '@island.is/nest/config'
import { Configuration } from '../../gen/fetch'
import { DistrictCommissionersClientConfig } from './districtCommissioners.config'

/**
 * Provides a generated API on the `IslandMinarSidur` service. Each API
 * exchanges the user's token for its own scope.
 */
export const createApiProvider = <T>(
  api: new (configuration: Configuration) => T,
  { name, scope }: { name: string; scope: string },
): Provider<T> => ({
  provide: api,
  scope: LazyDuringDevScope,
  useFactory: (
    xroadConfig: ConfigType<typeof XRoadConfig>,
    config: ConfigType<typeof DistrictCommissionersClientConfig>,
    idsClientConfig: ConfigType<typeof IdsClientConfig>,
  ) =>
    new api(
      new Configuration({
        fetchApi: createEnhancedFetch({
          name,
          organizationSlug: 'syslumenn',
          autoAuth: idsClientConfig.isConfigured
            ? {
                mode: 'tokenExchange',
                issuer: idsClientConfig.issuer,
                clientId: idsClientConfig.clientId,
                clientSecret: idsClientConfig.clientSecret,
                scope: [scope],
              }
            : undefined,
        }),
        basePath: `${xroadConfig.xRoadBasePath}/r1/${config.xRoadServicePath}`,
        headers: {
          'X-Road-Client': xroadConfig.xRoadClient,
          Accept: 'application/json',
        },
      }),
    ),
  inject: [
    XRoadConfig.KEY,
    DistrictCommissionersClientConfig.KEY,
    IdsClientConfig.KEY,
  ],
})
