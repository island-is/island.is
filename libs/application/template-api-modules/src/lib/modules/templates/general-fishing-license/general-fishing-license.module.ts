import { Module } from '@nestjs/common'
import { SharedTemplateAPIModule } from '../../shared'
import { GeneralFishingLicenseService } from './general-fishing-license.service'
import { FishingLicenseClientModule } from '@island.is/clients/fishing-license'
import { FishingLicenseV2ClientModule } from '@island.is/clients/fishing-license-v2'
import { FeatureFlagModule } from '@island.is/nest/feature-flags'
import { PaymentModule } from '@island.is/application/api/payment'
import { AwsModule } from '@island.is/nest/aws'

@Module({
  imports: [
    SharedTemplateAPIModule,
    FishingLicenseClientModule,
    FishingLicenseV2ClientModule,
    FeatureFlagModule,
    PaymentModule,
    AwsModule,
  ],
  providers: [GeneralFishingLicenseService],
  exports: [GeneralFishingLicenseService],
})
export class GeneralFishingLicenseModule {}
