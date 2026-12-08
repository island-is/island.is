import { Module } from '@nestjs/common'
import { DistrictCommissionersScope } from '@island.is/auth/scopes'
import { RettindiFyrirIslandIsApi } from '../../../gen/fetch'
import { createApiProvider } from '../apiProvider'
import { DistrictCommissionersLicensesService } from './districtCommissionersLicenses.service'

@Module({
  providers: [
    createApiProvider(RettindiFyrirIslandIsApi, {
      name: 'clients-district-commissioners-licenses',
      scope: DistrictCommissionersScope.dcLicensesScope,
    }),
    DistrictCommissionersLicensesService,
  ],
  exports: [DistrictCommissionersLicensesService, RettindiFyrirIslandIsApi],
})
export class DistrictCommissionersLicensesClientModule {}
