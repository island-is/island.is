import { Module } from '@nestjs/common'

import { MunicipalitiesFinancialAidClientModule } from '@island.is/clients/municipalities-financial-aid'

import { SharedTemplateAPIModule } from '../../shared'
import { FinancialAidService } from './financial-aid.service'
import { RvkFinancialAidClientModule } from '@island.is/clients/rvk-financial-aid'
import { FeatureFlagModule } from '@island.is/nest/feature-flags'

@Module({
  imports: [
    MunicipalitiesFinancialAidClientModule,
    RvkFinancialAidClientModule,
    SharedTemplateAPIModule,
    FeatureFlagModule,
  ],
  providers: [FinancialAidService],
  exports: [FinancialAidService],
})
export class FinancialAidModule {}
