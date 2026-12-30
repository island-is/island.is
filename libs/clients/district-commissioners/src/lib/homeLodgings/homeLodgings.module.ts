import { Module } from '@nestjs/common'
import { DistrictCommissionersScope } from '@island.is/auth/scopes'
import { IslandISHeimagistingarApi } from '../../../gen/fetch'
import { createApiProvider } from '../apiProvider'
import { DistrictCommissionersHomeLodgingsService } from './homeLodgings.service'

@Module({
  providers: [
    createApiProvider(IslandISHeimagistingarApi, {
      name: 'clients-district-commissioners-home-lodgings',
      scope: DistrictCommissionersScope.homeLodgingsScope,
    }),
    DistrictCommissionersHomeLodgingsService,
  ],
  exports: [DistrictCommissionersHomeLodgingsService],
})
export class DistrictCommissionersHomeLodgingsClientModule {}
