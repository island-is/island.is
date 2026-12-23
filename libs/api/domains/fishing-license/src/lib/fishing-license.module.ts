import { FishingLicenseClientModule } from '@island.is/clients/fishing-license'
import { FishingLicenseV2ClientModule } from '@island.is/clients/fishing-license-v2'
import { FeatureFlagModule } from '@island.is/nest/feature-flags'
import { Module } from '@nestjs/common'
import { FishingLicenseService } from './fishing-license.service'
import { FishingLicenseResolver } from '../graphql/fishing-license.resolver'

@Module({
  imports: [
    FishingLicenseClientModule,
    FishingLicenseV2ClientModule,
    FeatureFlagModule,
  ],
  controllers: [],
  providers: [FishingLicenseService, FishingLicenseResolver],
})
export class FishingLicenseModule {}
