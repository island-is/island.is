import { Module } from '@nestjs/common'
import { DrivingLicenseModule } from '@island.is/api/domains/driving-license'
import { SharedTemplateAPIModule } from '../../../shared'
import { DrivingLicenseRenewal65Service } from './driving-license-renewal-65.service'

@Module({
  imports: [SharedTemplateAPIModule, DrivingLicenseModule],
  providers: [DrivingLicenseRenewal65Service],
  exports: [DrivingLicenseRenewal65Service],
})
export class DrivingLicenseRenewal65Module {}
