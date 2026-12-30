import { Module } from '@nestjs/common'
import { DistrictCommissionersScope } from '@island.is/auth/scopes'
import { StaediskortaMalApi } from '../../../gen/fetch'
import { createApiProvider } from '../apiProvider'
import { PCardService } from './pCard.service'

@Module({
  providers: [
    createApiProvider(StaediskortaMalApi, {
      name: 'clients-p-card',
      scope: DistrictCommissionersScope.pCardScope,
    }),
    PCardService,
  ],
  exports: [PCardService],
})
export class PCardClientModule {}
