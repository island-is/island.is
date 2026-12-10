import { Global, Module } from '@nestjs/common'

import { FeatureFlagModule } from '@island.is/nest/feature-flags'

import { PasskeyRestrictionGuard } from './passkey-restriction.guard'
import { PasskeyRestrictionResolver } from './passkey-restriction.resolver'
import { PasskeyRestrictionService } from './passkey-restriction.service'

@Global()
@Module({
  imports: [FeatureFlagModule],
  providers: [
    PasskeyRestrictionResolver,
    PasskeyRestrictionService,
    PasskeyRestrictionGuard,
  ],
  exports: [PasskeyRestrictionService, PasskeyRestrictionGuard],
})
export class PasskeyRestrictionModule {}
