import { Injectable, Inject } from '@nestjs/common'
import { verify } from 'jsonwebtoken'
import { ConfigType } from '@nestjs/config'
import * as kennitala from 'kennitala'

import { GetPaymentFlowInput } from './dto/getPaymentFlow.input'
import { GetPaymentFlowResponse } from './dto/getPaymentFlow.response'
import {
  PaymentsApi,
  VerificationStatusResponse,
  VerificationCallbackInput,
  GetPaymentFlowDTOBankTransferPendingStatusEnum,
  GetPaymentFlowDTOLastBankTransferFailureEnum,
  GetPaymentFlowDTOPaymentStatusEnum,
  CreateBankTransferInputLocaleEnum,
  VerifyBankTransferResponsePendingStatusEnum,
  VerifyBankTransferResponseFailureReasonEnum,
} from '@island.is/clients/payments'

import { VerifyCardInput } from './dto/verifyCard.input'
import { PayerRequestInfo, toVerifyCardResponse } from './payments.utils'
import { VerifyCardResponse } from './dto/verifyCard.response'
import { ChargeCardInput } from './dto/chargeCard.input'
import { ChargeCardResponse } from './dto/chargeCard.response'
import { CardVerificationCallbackInput } from './dto/cardVerificationCallback.input'
import { PaymentsApiModuleConfig } from './payments.config'
import { CreateInvoiceInput } from './dto/createInvoice.input'
import { CreateInvoiceResponse } from './dto/createInvoice.response'
import { CardVerificationResponse } from './dto/cardVerificationCallback.response'
import { GetPaymentFlowsInput } from './dto/getPaymentFlows.input'
import { GetPaymentFlowsResponse } from './dto/getPaymentFlows.response'
import { ValidateApplePayMerchantResponse } from './dto/validateApplePayMerchant.response'
import { ApplePayChargeResponse } from './dto/applePayCharge.response'
import { ApplePayChargeInput } from './dto/applePayCharge.input'
import {
  GooglePayChargeInput,
  GooglePayChargeVerifiedInput,
} from './dto/googlePayCharge.input'
import { GooglePayChargeResponse } from './dto/googlePayCharge.response'
import { CreateBankTransferInput } from './dto/createBankTransfer.input'
import { CreateBankTransferResponse } from './dto/createBankTransfer.response'
import { VerifyBankTransferInput } from './dto/verifyBankTransfer.input'
import { VerifyBankTransferResponse } from './dto/verifyBankTransfer.response'
import { CancelBankTransferInput } from './dto/cancelBankTransfer.input'
import { CancelBankTransferResponse } from './dto/cancelBankTransfer.response'

const toRegisteredPendingStatus = (
  pendingStatus?: VerifyBankTransferResponsePendingStatusEnum,
): GetPaymentFlowDTOBankTransferPendingStatusEnum | undefined => {
  switch (pendingStatus) {
    case undefined:
      return undefined
    case VerifyBankTransferResponsePendingStatusEnum.sca_required:
      return GetPaymentFlowDTOBankTransferPendingStatusEnum.sca_required
    case VerifyBankTransferResponsePendingStatusEnum.processing:
      return GetPaymentFlowDTOBankTransferPendingStatusEnum.processing
    default: {
      const exhaustive: never = pendingStatus
      return exhaustive
    }
  }
}

const toRegisteredFailureReason = (
  failureReason?: VerifyBankTransferResponseFailureReasonEnum,
): GetPaymentFlowDTOLastBankTransferFailureEnum | undefined => {
  switch (failureReason) {
    case undefined:
      return undefined
    case VerifyBankTransferResponseFailureReasonEnum.rejected:
      return GetPaymentFlowDTOLastBankTransferFailureEnum.rejected
    case VerifyBankTransferResponseFailureReasonEnum.cancelled:
      return GetPaymentFlowDTOLastBankTransferFailureEnum.cancelled
    case VerifyBankTransferResponseFailureReasonEnum.error:
      return GetPaymentFlowDTOLastBankTransferFailureEnum.error
    case VerifyBankTransferResponseFailureReasonEnum.expired:
      return GetPaymentFlowDTOLastBankTransferFailureEnum.expired
    default: {
      const exhaustive: never = failureReason
      return exhaustive
    }
  }
}

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PaymentsApiModuleConfig.KEY)
    private readonly config: ConfigType<typeof PaymentsApiModuleConfig>,
    private readonly paymentsApi: PaymentsApi,
  ) {}

  getPaymentFlow(
    input: GetPaymentFlowInput,
    includeEvents = false,
  ): Promise<GetPaymentFlowResponse> {
    return this.paymentsApi.paymentFlowControllerGetPaymentFlow({
      id: input.id,
      includeEvents,
    })
  }

  getVerificationStatus(
    input: GetPaymentFlowInput,
  ): Promise<VerificationStatusResponse> {
    return this.paymentsApi.cardPaymentControllerVerificationStatus({
      paymentFlowId: input.id,
    })
  }

  async verifyCard(
    verifyCardInput: VerifyCardInput,
    payerRequestInfo: PayerRequestInfo,
  ): Promise<VerifyCardResponse> {
    const { browserInfo, ...cardInput } = verifyCardInput

    const verification = await this.paymentsApi.cardPaymentControllerVerify({
      verifyCardInput: {
        ...cardInput,
        // ip, userAgent and acceptHeader describe the payer's request as
        // observed by this API and are derived server-side, never trusted
        // from client input.
        browserInfo: browserInfo && {
          ...browserInfo,
          ...payerRequestInfo,
        },
      },
    })

    return toVerifyCardResponse(verification)
  }

  async verifyCardCallback(
    cardVerificationInput: CardVerificationCallbackInput,
  ): Promise<CardVerificationResponse> {
    const { verificationToken } = cardVerificationInput

    let decoded: null | VerificationCallbackInput = null

    try {
      decoded = verify(
        verificationToken,
        this.config.verificationCallbackSigningSecret,
      ) as VerificationCallbackInput
    } catch (e) {
      // pass
    }

    if (!decoded) {
      throw new Error('Invalid verification token')
    }

    const { cavv, xid, md, mdStatus, dsTransId } = decoded

    if (!cavv || !xid || !md || !mdStatus || !dsTransId) {
      throw new Error('Invalid verification token contents')
    }

    if (!['1', 'Y'].includes(mdStatus.toUpperCase())) {
      throw new Error('Verification token does not indicate a successful 3DS authentication')
    }

    return this.paymentsApi.cardPaymentControllerVerificationCallback({
      verificationCallbackInput: {
        cavv,
        xid,
        md,
        mdStatus,
        dsTransId,
      },
    })
  }

  async chargeCard(
    chargeCardInput: ChargeCardInput,
  ): Promise<ChargeCardResponse> {
    // ChargeCardInput inherits the verification-only 3DS fields from
    // VerifyCardInput in the GraphQL schema; the payments service charge
    // endpoint does not accept them.
    const { cardholderName, browserInfo, ...restInput } = chargeCardInput

    const response = await this.paymentsApi.cardPaymentControllerCharge({
      chargeCardInput: restInput,
    })

    const { isSuccess, responseCode } = response

    return {
      isSuccess,
      // Declines come back as errors, so this is an approval's, which nothing reads
      responseCode: responseCode ?? '',
    }
  }

  async createInvoice(
    createInvoiceInput: CreateInvoiceInput,
  ): Promise<CreateInvoiceResponse> {
    return this.paymentsApi.invoicePaymentControllerCreate({
      createInvoiceInput,
    })
  }

  async createBankTransfer(
    createBankTransferInput: CreateBankTransferInput,
  ): Promise<CreateBankTransferResponse> {
    const locale = Object.values(CreateBankTransferInputLocaleEnum).includes(
      createBankTransferInput.locale as CreateBankTransferInputLocaleEnum,
    )
      ? (createBankTransferInput.locale as CreateBankTransferInputLocaleEnum)
      : CreateBankTransferInputLocaleEnum.is

    return this.paymentsApi.bankTransferControllerCreate({
      createBankTransferInput: {
        ...createBankTransferInput,
        locale,
      },
    })
  }

  async verifyBankTransfer(
    verifyBankTransferInput: VerifyBankTransferInput,
  ): Promise<VerifyBankTransferResponse> {
    const response = await this.paymentsApi.bankTransferControllerVerify({
      verifyBankTransferInput,
    })

    return {
      ...response,
      pendingStatus: toRegisteredPendingStatus(response.pendingStatus),
      failureReason: toRegisteredFailureReason(response.failureReason),
    }
  }

  async cancelBankTransfer(
    cancelBankTransferInput: CancelBankTransferInput,
  ): Promise<CancelBankTransferResponse> {
    return this.paymentsApi.bankTransferControllerCancel({
      cancelBankTransferInput,
    })
  }

  async getJwks() {
    return this.paymentsApi.jwksControllerServeJwks()
  }

  async getPaymentFlows(
    input: GetPaymentFlowsInput,
  ): Promise<GetPaymentFlowsResponse> {
    const xQueryNationalId =
      input.search && kennitala.isValid(input.search)
        ? kennitala.sanitize(input.search)
        : ''
    const response =
      await this.paymentsApi.paymentFlowControllerGetPaymentFlows({
        after: input.after,
        before: input.before,
        xQueryNationalId,
        search: xQueryNationalId ? '' : input.search,
      })

    return {
      ...response,
      data: response.data.map((flow) => ({
        ...flow,
        paymentStatus:
          flow.paymentStatus as unknown as GetPaymentFlowDTOPaymentStatusEnum,
      })),
    }
  }

  async validateApplePayMerchant(
    validationURL: string,
  ): Promise<ValidateApplePayMerchantResponse> {
    return this.paymentsApi.cardPaymentControllerValidateApplePayMerchant({
      validateApplePayMerchantInput: { validationURL },
    })
  }

  async chargeApplePay(
    applePayChargeInput: ApplePayChargeInput,
  ): Promise<ApplePayChargeResponse> {
    const response = await this.paymentsApi.cardPaymentControllerChargeApplePay(
      {
        applePayChargeInput,
      },
    )

    const { isSuccess, responseCode } = response

    return {
      isSuccess,
      // Declines come back as errors, so this is an approval's, which nothing reads
      responseCode: responseCode ?? '',
    }
  }

  async chargeGooglePay(
    googlePayChargeInput: GooglePayChargeInput,
    payerRequestInfo: PayerRequestInfo,
  ): Promise<GooglePayChargeResponse> {
    const { browserInfo, ...chargeInput } = googlePayChargeInput

    const { status, payment, verification } =
      await this.paymentsApi.cardPaymentControllerChargeGooglePay({
        googlePayChargeInput: {
          ...chargeInput,
          // As for verifyCard: the payer's own request, derived server-side
          browserInfo: browserInfo && {
            ...browserInfo,
            ...payerRequestInfo,
          },
        },
      })

    return {
      status,
      payment: payment && {
        isSuccess: payment.isSuccess,
        responseCode: payment.responseCode ?? '',
      },
      verification: verification && toVerifyCardResponse(verification),
    }
  }

  async chargeGooglePayVerified(
    googlePayChargeVerifiedInput: GooglePayChargeVerifiedInput,
  ): Promise<ChargeCardResponse> {
    const { isSuccess, responseCode } =
      await this.paymentsApi.cardPaymentControllerChargeGooglePayVerified({
        googlePayChargeVerifiedInput,
      })

    return {
      isSuccess,
      // Declines come back as errors, so this is an approval's, which nothing reads
      responseCode: responseCode ?? '',
    }
  }
}
