import { Args, Query, Resolver } from '@nestjs/graphql'
import { UseGuards } from '@nestjs/common'
import { IdsUserGuard, ScopesGuard } from '@island.is/auth-nest-tools'
import { PaymentCatalogResponse } from './models/index'
import { PaymentCatalogInput } from './dto/paymentCatalogInput.input'
import { PaymentCatalogService } from './api-domains-payment.service'

@UseGuards(IdsUserGuard, ScopesGuard)
@Resolver()
export class PaymentResolver {
  constructor(private readonly paymentCatalogService: PaymentCatalogService) {}

  @Query(() => PaymentCatalogResponse)
  async paymentCatalog(
    @Args('input', { type: () => PaymentCatalogInput })
    input: PaymentCatalogInput,
  ): Promise<PaymentCatalogResponse> {
    if (!input?.performingOrganizationID) {
      throw Error('Missing performing organization ID')
    }

    return {
      items: await this.paymentCatalogService.getCatalog(
        input.performingOrganizationID,
      ),
    }
  }
}
