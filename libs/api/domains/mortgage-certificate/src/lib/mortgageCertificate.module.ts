import { Module } from '@nestjs/common'
import { MainResolver } from './graphql'
import { MortgageCertificateService } from './mortgageCertificate.service'
import { SyslumennClientModule } from '@island.is/clients/syslumenn'
import { NationalRegistryV3ClientModule } from '@island.is/clients/national-registry-v3'

@Module({
  providers: [MainResolver, MortgageCertificateService],
  imports: [SyslumennClientModule, NationalRegistryV3ClientModule],
  exports: [MortgageCertificateService],
})
export class MortgageCertificateModule {}
