import { Module } from '@nestjs/common'
import { PaymentResolver } from './api-domains-payment.resolver'
import { PaymentCatalogService } from './api-domains-payment.service'
import { ChargeFjsV2ClientModule } from '@island.is/clients/charge-fjs-v2'

@Module({
  imports: [ChargeFjsV2ClientModule],
  providers: [PaymentResolver, PaymentCatalogService],
})
export class ApiDomainsPaymentModule {}
