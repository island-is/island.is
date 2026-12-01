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
        try {
          await this.paymentsApi.refundControllerRefund({
            refundPaymentInput: {
              paymentFlowId: requestId,
              reasonForRefund: 'Charge deleted',
            },
          })
        } catch (error) {
          if (
            getErrorMessage(error) ===
            PaymentServiceCode.PaymentFlowNotEligibleToBeRefunded
          ) {
            // Nothing was paid, so there is nothing to refund
            await this.deleteUnpaidPaymentFlow(application.id, requestId)
          } else {
            throw error
          }
        }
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
   * An unpaid payment flow stays payable until it is deleted. Without this, a
   * user can still pay through its link after the application was pruned or
   * deleted, and the payment then reaches no application.
   */
  private async deleteUnpaidPaymentFlow(
    applicationId: string,
    paymentFlowId: string,
  ) {
    try {
      await this.paymentsApi.paymentFlowControllerDeletePaymentFlow({
        id: paymentFlowId,
      })
      this.logger.info(
        `Deleted unpaid payment flow for application ${applicationId}`,
      )
    } catch (error) {
      if (getErrorMessage(error) === PaymentServiceCode.PaymentFlowNotFound) {
        this.logger.info(
          `Payment flow for application ${applicationId} was already deleted`,
        )
        return
      }
      // Includes PaymentFlowAlreadyPaid: the user paid after the refund check.
      // Rethrowing keeps the application from being pruned in this run, so a
      // later run refunds the payment instead.
      throw error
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
