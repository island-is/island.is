import { NotFoundException } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { LOGGER_PROVIDER } from '@island.is/logging'
import {
  PaymentService,
  PaymentMethod,
  PaymentModuleConfig,
} from '@island.is/application/api/payment'
import { PaymentsApi } from '@island.is/clients/payments'
import { FetchError } from '@island.is/clients/middlewares'
import {
  ApplicationStatus,
  ApplicationTypes,
} from '@island.is/application/types'
import { PaymentServiceCode } from '@island.is/shared/constants'
import { createApplication } from '@island.is/application/testing'
import { ApplicationChargeService } from './application-charge.service'

describe('ApplicationChargeService', () => {
  let service: ApplicationChargeService
  let mockPaymentService: {
    findPaymentsByApplicationIds: jest.Mock
    findPaymentByApplicationId: jest.Mock
  }

  const mockPaymentsApi = {
    refundControllerRefund: jest.fn(),
    paymentFlowControllerDeletePaymentFlow: jest.fn(),
  }

  const mockLogger = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    child: jest.fn(),
  }

  const mockConfig = {
    clientLocationOrigin: 'https://island.is',
  }

  beforeEach(async () => {
    mockLogger.child.mockReturnValue(mockLogger)

    mockPaymentService = {
      findPaymentsByApplicationIds: jest.fn(),
      findPaymentByApplicationId: jest.fn(),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApplicationChargeService,
        { provide: LOGGER_PROVIDER, useValue: mockLogger },
        { provide: PaymentService, useValue: mockPaymentService },
        { provide: PaymentsApi, useValue: mockPaymentsApi },
        { provide: PaymentModuleConfig.KEY, useValue: mockConfig },
      ],
    }).compile()

    service = module.get<ApplicationChargeService>(ApplicationChargeService)
  })

  afterEach(() => {
    jest.resetAllMocks()
  })

  describe('deleteCharge', () => {
    const paymentFlowId = 'payment-flow-id'
    const application = {
      id: 'application-id',
      typeId: ApplicationTypes.EXAMPLE_PAYMENT,
      state: 'payment',
      status: ApplicationStatus.IN_PROGRESS,
    }

    const problem = (detail: string) =>
      FetchError.buildMock(
        {
          status: 400,
          headers: { 'content-type': 'application/problem+json' },
        },
        JSON.stringify({ status: 400, detail }),
      )

    beforeEach(() => {
      const definition = JSON.stringify({
        paymentUrl: `https://island.is/greida/${paymentFlowId}`,
      })
      mockPaymentService.findPaymentByApplicationId.mockResolvedValue({
        application_id: application.id,
        fulfilled: false,
        request_id: paymentFlowId,
        definition,
        dataValues: { definition },
      })
    })

    it('deletes an unpaid payment flow so it can no longer be paid', async () => {
      mockPaymentsApi.refundControllerRefund.mockRejectedValue(
        await problem(PaymentServiceCode.PaymentFlowNotEligibleToBeRefunded),
      )

      await service.deleteCharge(application)

      expect(
        mockPaymentsApi.paymentFlowControllerDeletePaymentFlow,
      ).toHaveBeenCalledWith({ id: paymentFlowId })
    })

    it('accepts a payment flow that was already deleted', async () => {
      mockPaymentsApi.refundControllerRefund.mockRejectedValue(
        await problem(PaymentServiceCode.PaymentFlowNotEligibleToBeRefunded),
      )
      mockPaymentsApi.paymentFlowControllerDeletePaymentFlow.mockRejectedValue(
        await problem(PaymentServiceCode.PaymentFlowNotFound),
      )

      await expect(service.deleteCharge(application)).resolves.toBeUndefined()
    })

    it('deletes a paid payment flow after refunding it, so it can not be paid again', async () => {
      mockPaymentsApi.refundControllerRefund.mockResolvedValue({
        success: true,
      })

      await service.deleteCharge(application)

      expect(mockPaymentsApi.refundControllerRefund).toHaveBeenCalledWith({
        refundPaymentInput: {
          paymentFlowId,
          reasonForRefund: 'Charge deleted',
        },
      })
      expect(
        mockPaymentsApi.paymentFlowControllerDeletePaymentFlow,
      ).toHaveBeenCalledWith({ id: paymentFlowId })
    })

    it('refunds a payment made during deletion, then deletes the flow', async () => {
      mockPaymentsApi.refundControllerRefund
        .mockRejectedValueOnce(
          await problem(PaymentServiceCode.PaymentFlowNotEligibleToBeRefunded),
        )
        .mockResolvedValueOnce({ success: true })
      mockPaymentsApi.paymentFlowControllerDeletePaymentFlow
        .mockRejectedValueOnce(
          await problem(PaymentServiceCode.PaymentFlowAlreadyPaid),
        )
        .mockResolvedValueOnce({})

      await service.deleteCharge(application)

      expect(mockPaymentsApi.refundControllerRefund).toHaveBeenCalledTimes(2)
      expect(
        mockPaymentsApi.paymentFlowControllerDeletePaymentFlow,
      ).toHaveBeenCalledTimes(2)
    })

    it('does not throw or refund again when the flow still reads as paid after its refund', async () => {
      mockPaymentsApi.refundControllerRefund.mockResolvedValue({
        success: true,
      })
      mockPaymentsApi.paymentFlowControllerDeletePaymentFlow.mockRejectedValue(
        await problem(PaymentServiceCode.PaymentFlowAlreadyPaid),
      )

      await expect(service.deleteCharge(application)).resolves.toBeUndefined()
      expect(mockPaymentsApi.refundControllerRefund).toHaveBeenCalledTimes(1)
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('refunds a payment made during deletion only once when the flow still reads as paid after that refund', async () => {
      mockPaymentsApi.refundControllerRefund
        .mockRejectedValueOnce(
          await problem(PaymentServiceCode.PaymentFlowNotEligibleToBeRefunded),
        )
        .mockResolvedValueOnce({ success: true })
      mockPaymentsApi.paymentFlowControllerDeletePaymentFlow.mockRejectedValue(
        await problem(PaymentServiceCode.PaymentFlowAlreadyPaid),
      )

      await expect(service.deleteCharge(application)).resolves.toBeUndefined()
      expect(mockPaymentsApi.refundControllerRefund).toHaveBeenCalledTimes(2)
      expect(
        mockPaymentsApi.paymentFlowControllerDeletePaymentFlow,
      ).toHaveBeenCalledTimes(2)
    })

    it('goes ahead when an unpaid payment flow can not be deleted, and logs an error', async () => {
      mockPaymentsApi.refundControllerRefund.mockRejectedValue(
        await problem(PaymentServiceCode.PaymentFlowNotEligibleToBeRefunded),
      )
      mockPaymentsApi.paymentFlowControllerDeletePaymentFlow.mockRejectedValue(
        await problem(PaymentServiceCode.ChargeItemCodesNotFound),
      )

      await expect(service.deleteCharge(application)).resolves.toBeUndefined()
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('goes ahead when a refunded payment flow can not be deleted, without refunding again', async () => {
      mockPaymentsApi.refundControllerRefund.mockResolvedValue({
        success: true,
      })
      mockPaymentsApi.paymentFlowControllerDeletePaymentFlow.mockRejectedValue(
        new Error('Delete failed'),
      )

      await expect(service.deleteCharge(application)).resolves.toBeUndefined()
      expect(mockPaymentsApi.refundControllerRefund).toHaveBeenCalledTimes(1)
    })

    it('throws when a flow reads as paid during deletion but has nothing to refund', async () => {
      mockPaymentsApi.refundControllerRefund.mockRejectedValue(
        await problem(PaymentServiceCode.PaymentFlowNotEligibleToBeRefunded),
      )
      mockPaymentsApi.paymentFlowControllerDeletePaymentFlow.mockRejectedValueOnce(
        await problem(PaymentServiceCode.PaymentFlowAlreadyPaid),
      )

      await expect(service.deleteCharge(application)).rejects.toThrow(
        'reads as paid but was not refunded',
      )
    })

    it('throws when a payment made during deletion can not be refunded', async () => {
      mockPaymentsApi.refundControllerRefund
        .mockRejectedValueOnce(
          await problem(PaymentServiceCode.PaymentFlowNotEligibleToBeRefunded),
        )
        .mockRejectedValueOnce(new Error('Refund failed'))
      mockPaymentsApi.paymentFlowControllerDeletePaymentFlow.mockRejectedValueOnce(
        await problem(PaymentServiceCode.PaymentFlowAlreadyPaid),
      )

      await expect(service.deleteCharge(application)).rejects.toThrow(
        'Refund failed',
      )
    })
  })

  describe('getApplicationLink', () => {
    it('should return a link with slug and application id', async () => {
      const application = createApplication({
        typeId: ApplicationTypes.EXAMPLE_COMMON_ACTIONS,
      })

      const link = await service.getApplicationLink(application)

      expect(link).toBe(
        `https://island.is/umsoknir/example-common-actions/${application.id}`,
      )
    })

    it('should throw NotFoundException when typeId is missing', async () => {
      const application = createApplication({
        typeId: undefined as unknown as ApplicationTypes,
      })

      await expect(service.getApplicationLink(application)).rejects.toThrow(
        new NotFoundException(
          `application type id was not found for application id ${application.id}`,
        ),
      )
    })
  })

  describe('getInvoicePaymentApplicationIds', () => {
    it('should return an empty set when no application ids are provided', async () => {
      const result = await service.getInvoicePaymentApplicationIds([])

      expect(result).toEqual(new Set())
      expect(
        mockPaymentService.findPaymentsByApplicationIds,
      ).not.toHaveBeenCalled()
    })

    it('should return only application ids with invoice payments', async () => {
      const invoiceAppId = 'invoice-app-id'
      const cardAppId = 'card-app-id'
      const applicationIds = [invoiceAppId, cardAppId, 'no-payment-app-id']

      mockPaymentService.findPaymentsByApplicationIds.mockResolvedValue([
        {
          application_id: invoiceAppId,
          payment_method: PaymentMethod.INVOICE,
        },
        {
          application_id: cardAppId,
          payment_method: PaymentMethod.CARD,
        },
      ])

      const result = await service.getInvoicePaymentApplicationIds(
        applicationIds,
      )

      expect(
        mockPaymentService.findPaymentsByApplicationIds,
      ).toHaveBeenCalledWith(applicationIds)
      expect(result).toEqual(new Set([invoiceAppId]))
    })

    it('should deduplicate invoice application ids', async () => {
      const applicationId = 'invoice-app-id'

      mockPaymentService.findPaymentsByApplicationIds.mockResolvedValue([
        {
          application_id: applicationId,
          payment_method: PaymentMethod.INVOICE,
        },
        {
          application_id: applicationId,
          payment_method: PaymentMethod.INVOICE,
        },
      ])

      const result = await service.getInvoicePaymentApplicationIds([
        applicationId,
      ])

      expect(result).toEqual(new Set([applicationId]))
    })
  })
})
