import { Global, Module } from '@nestjs/common'

import { CibaClientModule } from '@island.is/auth/step-up'
import { createRedisCluster } from '@island.is/cache'
import { IdsClientConfig, type ConfigType } from '@island.is/nest/config'
import { FeatureFlagModule } from '@island.is/nest/feature-flags'

import { StepUpConfig } from './step-up.config'
import { StepUpGuard } from './step-up.guard'
import { StepUpResolver } from './step-up.resolver'
import { StepUpService } from './step-up.service'
import { RedisUnlockStore, STEP_UP_UNLOCK_STORE } from './step-up.store'

/** Global, so any domain can put @StepUpRequired on its resolvers. */
@Global()
@Module({
  imports: [
    FeatureFlagModule,
    CibaClientModule.register({
      inject: [IdsClientConfig.KEY, StepUpConfig.KEY],
      useFactory: (
        ids: ConfigType<typeof IdsClientConfig>,
        config: ConfigType<typeof StepUpConfig>,
      ) => ({
        // Unconfigured, e.g. when generating the schema, the client fails on use instead.
        ...(ids.isConfigured
          ? {
              issuer: ids.issuer,
              clientId: ids.clientId,
              clientSecret: ids.clientSecret,
            }
          : { issuer: '', clientId: '' }),
        scope: config.scope,
        requiredAcr: config.requiredAcr,
      }),
    }),
  ],
  providers: [
    StepUpResolver,
    StepUpService,
    StepUpGuard,
    {
      provide: STEP_UP_UNLOCK_STORE,
      inject: [StepUpConfig.KEY],
      useFactory: (config: ConfigType<typeof StepUpConfig>) =>
        new RedisUnlockStore(
          createRedisCluster({
            name: 'api-step-up',
            nodes: config.redis.nodes,
            ssl: config.redis.ssl,
          }),
        ),
    },
  ],
  exports: [StepUpService, StepUpGuard],
})
export class StepUpModule {}
