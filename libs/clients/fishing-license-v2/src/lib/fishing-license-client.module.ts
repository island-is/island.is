import { Module } from '@nestjs/common'
import { ApiConfiguration } from './apiConfiguration'
import { exportedApis } from './apis'
import { FishingLicenseV2Service } from './fishing-license-service'

@Module({
  exports: [...exportedApis, FishingLicenseV2Service],
  providers: [ApiConfiguration, ...exportedApis, FishingLicenseV2Service],
})
export class FishingLicenseV2ClientModule {}
