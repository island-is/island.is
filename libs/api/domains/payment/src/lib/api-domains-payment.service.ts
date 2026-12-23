import { Inject, Injectable } from '@nestjs/common'
import {
  CatalogItem,
  ChargeFjsV2ClientService,
} from '@island.is/clients/charge-fjs-v2'
import { FetchError } from '@island.is/clients/middlewares'
import { LOGGER_PROVIDER } from '@island.is/logging'
import type { Logger } from '@island.is/logging'
import { getSuccessor } from './performingOrganization'

/**
 * Whether FJS answered that a catalog can't be used. Timeouts, network errors,
 * rate limits and gateway errors say nothing about the catalog. An HTTP 500
 * counts as an answer, since FJS may answer an id without a catalog that way.
 * So does a TypeError, which the client throws if the answer has no item list.
 */
const isCatalogAnswer = (error: unknown) =>
  error instanceof TypeError ||
  (error instanceof FetchError &&
    ![408, 429, 502, 503, 504].includes(error.status))

@Injectable()
export class PaymentCatalogService {
  constructor(
    private readonly chargeFjsV2ClientService: ChargeFjsV2ClientService,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {}

  /**
   * Fetches the FJS catalog of an institution. If the institution has moved to
   * a new national id, that catalog is used once it has every charge item the
   * old one has. If the old one can't be fetched there is nothing to compare
   * with, and the new one is used as it is, so that payments don't depend on the
   * old national id. The catalogs are never mixed, since a payment can only be
   * created on one national id. The items' performingOrgID says which one.
   */
  async getCatalog(performingOrgID: string): Promise<CatalogItem[]> {
    const successor = getSuccessor(performingOrgID)
    if (!successor) {
      return this.fetchCatalog(performingOrgID)
    }

    const [next, current] = await Promise.allSettled([
      this.fetchCatalog(successor),
      this.fetchCatalog(performingOrgID),
    ])

    if (next.status === 'rejected' && !isCatalogAnswer(next.reason)) {
      throw next.reason
    }

    const nextItems = next.status === 'fulfilled' ? next.value : []
    const currentItems = current.status === 'fulfilled' ? current.value : []
    const missingCodes = currentItems
      .map((item) => item.chargeItemCode)
      .filter((code) => !nextItems.some((item) => item.chargeItemCode === code))

    if (nextItems.length > 0 && missingCodes.length === 0) {
      return nextItems
    }

    this.logger.warn(
      `Could not use the FJS catalog of ${successor}, falling back to ${performingOrgID}`,
      {
        reason:
          next.status === 'rejected'
            ? next.reason.message
            : nextItems.length === 0
            ? 'catalog is empty'
            : `missing charge items: ${missingCodes.join(', ')}`,
      },
    )

    if (current.status === 'rejected') {
      throw current.reason
    }

    return currentItems
  }

  private async fetchCatalog(performingOrgID: string): Promise<CatalogItem[]> {
    const { item } =
      await this.chargeFjsV2ClientService.getCatalogByPerformingOrg({
        performingOrgID,
      })

    // The form system creates the payment on this national id, so make sure it
    // is the one the catalog was fetched for
    return item.map((catalogItem) => ({ ...catalogItem, performingOrgID }))
  }
}
