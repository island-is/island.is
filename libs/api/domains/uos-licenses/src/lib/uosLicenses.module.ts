import { Module } from '@nestjs/common'
import { FeatureFlagModule } from '@island.is/nest/feature-flags'
import { UosLicensesClientModule } from '@island.is/clients/uos-licenses'
import { UosLicensesResolver } from './uosLicenses.resolver'
import { UosLicensesService } from './uosLicenses.service'

@Module({
  imports: [FeatureFlagModule, UosLicensesClientModule],
  providers: [UosLicensesResolver, UosLicensesService],
})
export class UosLicensesModule {}
