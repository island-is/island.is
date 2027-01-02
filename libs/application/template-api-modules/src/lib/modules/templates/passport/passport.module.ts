import { Module } from '@nestjs/common'
import { PassportService } from './passport.service'
import { SharedTemplateAPIModule } from '../../shared'
import { DisabilityLicenseClientModule } from '@island.is/clients/disability-license'
import { PassportsClientModule } from '@island.is/clients/passports'

@Module({
  imports: [
    SharedTemplateAPIModule,
    PassportsClientModule,
    DisabilityLicenseClientModule,
  ],
  providers: [PassportService],
  exports: [PassportService],
})
export class PassportModule {}
