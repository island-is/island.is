import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import { Application } from '@island.is/application/api/core'
import { LOGGER_PROVIDER } from '@island.is/logging'
import type { Logger } from '@island.is/logging'
import { getApplicationTemplateByTypeId } from '@island.is/application/template-loader'
import {
  PaymentService,
  PaymentMethod,
  PaymentModuleConfig,
  isDebtPayment,
} from '@island.is/application/api/payment'
import { PaymentsApi } from '@island.is/clients/payments'
import { PaymentServiceCode } from '@island.is/shared/constants'
import { FetchError } from '@island.is/clients/middlewares'
import { ApplicationStatus } from '@island.is/application/types'
import { getSlugFromType } from '@island.is/application/core'
import { ConfigType } from '@nestjs/config'

const getErrorMessage = (error: Error): string | undefined =>
  error instanceof FetchError && error.problem
    ? error.problem.detail
    : error.message

@Injectable()
export class ApplicationChargeService {
  constructor(
    @Inject(LOGGER_PROVIDER)
    private logger: Logger,
    private paymentService: PaymentService,
    private readonly paymentsApi: PaymentsApi,
    @Inject(PaymentModuleConfig.KEY)
    private config: ConfigType<typeof PaymentModuleConfig>,
  ) {
    this.logger = logger.child({ context: 'ApplicationChargeService' })
  }

  async deleteCharge(
    application: Pick<Application, 'id' | 'typeId' | 'state' | 'status'>,
  ) {
    try {
      const payment = await this.paymentService.findPaymentByApplicationId(
        application.id,
      )

      // No need to delete charge if never existed
      if (!payment) {
        this.logger.info(
          `Not deleting charge for application ${application.id} because it does not have a payment`,
        )
        return
      }

      // services-payments alone refunds a debt payment; FJS has no reversal
      if (isDebtPayment(payment)) {
        this.logger.info(
          `Not deleting charge for application ${application.id} because it is a debt payment`,
        )
        return
      }

      // No need to delete charge if already paid (and should not be refunded)
      if (payment.fulfilled) {
        const template = await getApplicationTemplateByTypeId(
          application.typeId,
        )

        const stateConfig =
          template.stateMachineConfig.states[application.state]

        if (
          !stateConfig.meta?.lifecycle?.shouldDeleteChargeIfPaymentFulfilled
        ) {
          this.logger.info(
            `Not deleting charge for application ${application.id} because its lifecycle does not allow it`,
          )
          return
        }
        if (application.status === ApplicationStatus.COMPLETED) {
          this.logger.info(
            `Not deleting charge for application ${application.id} because it is completed`,
          )
          return
        }
      }
      // Delete the charge, using the ID we got from FJS
      const paymentUrl = JSON.parse(payment.definition as unknown as string)
        .paymentUrl as string
      let requestId = payment.request_id as string

      // new mockpayments are getting requestIds and fake urls
      //if requestId is not set, we need to get it from the paymentUrl
      if (!requestId && paymentUrl) {
        const url = new URL(paymentUrl)
        requestId = url.pathname.split('/').pop() ?? ''
        this.logger.info(
          'requestId not set, falling back to getting it from paymentUrl',
        )
      }

      if (requestId) {
        this.logger.info('deleteCharge chargeId', requestId)
        await this.refundAndDeletePaymentFlow(application.id, requestId)
      } else {
        this.logger.warn('No requestId found, skipping deleteCharge')
      }
    } catch (error) {
      this.logger.error(
        `Application charge delete error on id ${application.id}`,
        error,
      )

      throw error
    }
  }

  /**
   * Refunds the payment flow if it was paid, then deletes it. A flow stays
   * payable until it is deleted, also after a refund. Without the delete, a
   * user can still pay through its link after the application was pruned or
   * deleted, and the payment then reaches no application.
   */
  private async refundAndDeletePaymentFlow(
    applicationId: string,
    paymentFlowId: string,
  ) {
    let refunded = await this.refundPaymentFlowIfPaid(paymentFlowId)
    let deletion = await this.tryDeletePaymentFlow(applicationId, paymentFlowId)

    if (deletion === 'paid' && !refunded) {
      // Paid after the refund check, while the application is being pruned or
      // deleted. Nothing can receive this payment any more, so refund it now.
      this.logger.warn(
        `Payment flow for application ${applicationId} was paid during deletion, refunding it`,
      )
      refunded = await this.refundPaymentFlowIfPaid(paymentFlowId)
      if (!refunded) {
        throw new Error(
          `Payment flow for application ${applicationId} reads as paid but was not refunded`,
        )
      }
      deletion = await this.tryDeletePaymentFlow(applicationId, paymentFlowId)
    }

    if (deletion === 'paid') {
      // The refund went through, but services-payments restored the
      // fulfillment because its cleanup failed ("Refund succeeded but cleanup
      // failed"), so the flow still reads as paid. Don't throw: the caller
      // would retry, and its refund check would pass again and could pay the
      // money back twice.
      this.logger.error(
        `Payment flow for application ${applicationId} was refunded but still reads as paid, so it was not deleted. Delete it once services-payments has cleaned it up.`,
      )
      return
    }

    if (deletion === 'deleted') {
      this.logger.info(`Deleted payment flow for application ${applicationId}`)
    }
  }

  /** Returns whether a refund was made. */
  private async refundPaymentFlowIfPaid(
    paymentFlowId: string,
  ): Promise<boolean> {
    try {
      await this.paymentsApi.refundControllerRefund({
        refundPaymentInput: {
          paymentFlowId,
          reasonForRefund: 'Charge deleted',
        },
      })
      return true
    } catch (error) {
      // Not eligible means nothing was paid, so there is nothing to refund
      if (
        getErrorMessage(error) ===
        PaymentServiceCode.PaymentFlowNotEligibleToBeRefunded
      ) {
        return false
      }
      throw error
    }
  }

  /**
   * Deletes the payment flow. Returns 'paid' when it reads as paid, so it can
   * not be deleted.
   *
   * Best effort otherwise: services-payments looks up FJS (the charge catalog,
   * the payer's name) before it deletes, and those lookups can fail for good,
   * for example for a retired charge code. Such a failure is logged, not
   * thrown, so pruning or deleting the application goes ahead. The flow then
   * stays payable. Nothing was charged on an unpaid flow, and a refunded
   * flow's money has already gone back.
   */
  private async tryDeletePaymentFlow(
    applicationId: string,
    paymentFlowId: string,
  ): Promise<'deleted' | 'paid' | 'failed'> {
    try {
      await this.paymentsApi.paymentFlowControllerDeletePaymentFlow({
        id: paymentFlowId,
      })
      return 'deleted'
    } catch (error) {
      const message = getErrorMessage(error)
      // Already deleted, so there is nothing left to pay
      if (message === PaymentServiceCode.PaymentFlowNotFound) {
        return 'deleted'
      }
      if (message === PaymentServiceCode.PaymentFlowAlreadyPaid) {
        return 'paid'
      }
      this.logger.error(
        `Failed to delete payment flow ${paymentFlowId} for application ${applicationId}: ${message}`,
      )
      return 'failed'
    }
  }

  async getApplicationLink(application: Pick<Application, 'id' | 'typeId'>) {
    let applicationSlug
    if (application?.typeId) {
      applicationSlug = getSlugFromType(application.typeId)
    } else {
      throw new NotFoundException(
        `application type id was not found for application id ${application.id}`,
      )
    }

    const baseUrl = new URL(this.config.clientLocationOrigin)
    baseUrl.pathname = `umsoknir/${applicationSlug}/${application.id}`
    const baseUrlString = baseUrl.toString()

    return baseUrlString
  }

  async getInvoicePaymentApplicationIds(
    applicationIds: string[],
  ): Promise<Set<string>> {
    if (applicationIds.length === 0) {
      return new Set<string>()
    }
    const payments = await this.paymentService.findPaymentsByApplicationIds(
      applicationIds,
    )

    const invoiceAppIds = new Set<string>()

    for (const payment of payments) {
      if (payment.payment_method === PaymentMethod.INVOICE) {
        invoiceAppIds.add(payment.application_id)
      }
    }

    return invoiceAppIds
  }
}
