import { PaymentCatalogService } from '@island.is/api/domains/payment'
import { User } from '@island.is/auth-nest-tools'
import { CatalogItem, ExtraData } from '@island.is/clients/charge-fjs-v2'
import { PaymentsApi } from '@island.is/clients/payments'
import { CreatePaymentFlowInputAvailablePaymentMethodsEnum } from '@island.is/form-system/enums'
import { FieldTypesEnum, SectionTypes } from '@island.is/form-system/shared'
import { Logger, LOGGER_PROVIDER } from '@island.is/logging'
import { AuditService } from '@island.is/nest/audit'
import type { Locale } from '@island.is/shared/types'
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { ConfigType } from '@nestjs/config'
import { InjectModel } from '@nestjs/sequelize'
import { ApplicationsService } from '../applications/applications.service'
import type { ApplicationDto } from '../applications/models/dto/application.dto'
import { Value } from '../applications/models/value.model'
import type { FieldDto } from '../fields/models/dto/field.dto'
import { PaymentModuleConfig } from './payment.config'
import { Payment } from './payment.model'
import { CreateChargeResult } from './types/createChargeResult'
import { PaymentStatus } from './types/paymentStatus'

@Injectable()
export class PaymentService {
  constructor(
    @InjectModel(Payment)
    private paymentModel: typeof Payment,
    @Inject(PaymentModuleConfig.KEY)
    private config: ConfigType<typeof PaymentModuleConfig>,
    private readonly auditService: AuditService,
    private readonly applicationsService: ApplicationsService,
    @Inject(LOGGER_PROVIDER) private logger: Logger,
    private readonly paymentsApi: PaymentsApi,
    private readonly paymentCatalogService: PaymentCatalogService,
  ) {}

  async findPaymentByApplicationId(
    applicationId: string,
  ): Promise<Payment | null> {
    return this.paymentModel.findOne({
      where: { applicationId: applicationId },
    })
  }

  async refund(paymentFlowId: string, reason: string): Promise<void> {
    await this.paymentsApi.refundControllerRefund({
      refundPaymentInput: {
        paymentFlowId,
        reasonForRefund: reason,
      },
    })
  }

  async fulfillPayment(
    paymentId: string,
    applicationId: string,
    paymentFlowId: string,
  ): Promise<boolean> {
    try {
      const [updatedCount] = await this.paymentModel.update(
        {
          fulfilled: true,
          referenceId: paymentFlowId,
        },
        {
          where: {
            id: paymentId,
            applicationId: applicationId,
            fulfilled: false,
            requestId: paymentFlowId,
          },
        },
      )

      if (updatedCount === 1) {
        return true
      }

      const alreadyFulfilled = await this.paymentModel.findOne({
        where: {
          id: paymentId,
          applicationId: applicationId,
          fulfilled: true,
          requestId: paymentFlowId,
        },
      })

      if (alreadyFulfilled) {
        return true
      }

      this.logger.warn('Payment could not be fulfilled', {
        paymentId,
        applicationId,
        paymentFlowId,
        updatedCount,
      })
      return false
    } catch (error) {
      this.logger.error('Error fulfilling payment', error)
      throw error
    }
  }

  /**
   * Stores a new payment url along with what it charges, since the prices or the
   * organization may have changed since an earlier attempt that failed.
   *
   * @returns false if another request has stored a payment url in the meantime, or
   * if the payment has been paid
   */
  private async storePaymentFlow(
    payment: Payment,
    paymentDetails: ReturnType<PaymentService['getPaymentDetails']>,
    paymentUrl: string,
    requestId: string,
    locale: Locale,
  ): Promise<boolean> {
    const [updatedCount] = await this.paymentModel.update(
      {
        amount: paymentDetails.amount,
        definition: {
          ...paymentDetails.definition,
          paymentUrl,
          locale,
        } as object,
        requestId,
      },
      {
        where: {
          id: payment.id,
          applicationId: payment.applicationId,
          fulfilled: false,
          // Empty until a payment url has been stored
          requestId: payment.requestId ?? '',
        },
      },
    )

    return updatedCount > 0
  }

  async getStatus(applicationId: string, user: User): Promise<PaymentStatus> {
    await this.applicationsService.assertUserCanAccessApplication(
      applicationId,
      user,
    )

    const foundPayment = await this.findPaymentByApplicationId(applicationId)
    if (!foundPayment) {
      throw new NotFoundException(
        `payment object was not found for application id ${applicationId}`,
      )
    }

    if (foundPayment.user4 === 'mockuser4') {
      this.logger.info(
        'foundPayment.user4 is mockuser4 meaning this is a mocked payment, returning mock payment status',
      )
      return {
        fulfilled: foundPayment.fulfilled || false,
        paymentUrl: 'fakeurl',
        paymentId: foundPayment.id,
      }
    }

    const definition = foundPayment.dataValues.definition as {
      paymentUrl?: string
    }
    const paymentUrl: string = definition?.paymentUrl || ''

    return {
      fulfilled: foundPayment.fulfilled || false,
      paymentUrl,
      paymentId: foundPayment.id,
    }
  }

  async setUser4(
    applicationId: string,
    paymentId: string,
    user4: string,
  ): Promise<void> {
    await this.paymentModel.update(
      {
        user4,
      },
      {
        where: {
          id: paymentId,
          applicationId: applicationId,
        },
      },
    )
  }

  async createPaymentModel(
    catalogChargeItems: CatalogItem[],
    applicationId: string,
    performingOrganizationID: string,
  ): Promise<Payment> {
    const paymentModel = {
      applicationId: applicationId,
      fulfilled: false,
      ...this.getPaymentDetails(catalogChargeItems, performingOrganizationID),
      expiresAt: new Date(),
      requestId: '',
    }

    return await this.paymentModel.create(paymentModel)
  }

  private getPaymentDetails(
    catalogChargeItems: CatalogItem[],
    performingOrganizationID: string,
  ) {
    return {
      amount: catalogChargeItems.reduce(
        (sum, item) => sum + (item?.priceAmount || 0) * (item?.quantity || 1),
        0,
      ),
      definition: {
        performingOrganizationID,
        chargeType: catalogChargeItems[0].chargeType,
        charges: catalogChargeItems.map((chargeItem) => ({
          chargeItemName: chargeItem.chargeItemName,
          chargeItemCode: chargeItem.chargeItemCode,
          amount: chargeItem.priceAmount,
          quantity: chargeItem.quantity,
        })),
      },
    }
  }

  /**
   * The catalog may come from the institution's new national id instead of the
   * form owner's, see PaymentCatalogService in libs/api/domains/payment. The
   * payment has to be created on the national id the charge items came from.
   */
  private getChargeOrganizationID(
    performingOrganizationID: string,
    catalogChargeItems: CatalogItem[],
  ): string {
    const [organizationID = performingOrganizationID, ...others] = new Set(
      catalogChargeItems.map((chargeItem) => chargeItem.performingOrgID),
    )
    if (others.length > 0) {
      throw new BadRequestException(
        'All charge items must belong to the same organization',
      )
    }

    return organizationID
  }

  private getVisiblePaymentFields(application: ApplicationDto): FieldDto[] {
    return (application.sections ?? [])
      .filter(
        (section) =>
          !section.isHidden || section.sectionType === SectionTypes.PAYMENT,
      )
      .flatMap((section) => section.screens ?? [])
      .filter((screen) => screen && !screen.isHidden)
      .flatMap((screen) => screen.fields ?? [])
      .filter(
        (field): field is FieldDto =>
          field != null &&
          field.fieldType === FieldTypesEnum.PAYMENT &&
          !field.isHidden,
      )
  }

  private getPaymentQuantityFields(application: ApplicationDto): FieldDto[] {
    return (application.sections ?? [])
      .filter(
        (section) =>
          !section.isHidden || section.sectionType === SectionTypes.PAYMENT,
      )
      .flatMap((section) => section.screens ?? [])
      .filter((screen) => screen && !screen.isHidden)
      .flatMap((screen) => screen.fields ?? [])
      .filter(
        (field): field is FieldDto =>
          field != null &&
          field.fieldType === FieldTypesEnum.PAYMENT_QUANTITY &&
          !field.isHidden,
      )
  }

  private getPaymentQuantity(
    paymentField: FieldDto,
    quantityFields: FieldDto[],
  ): number {
    const quantityFieldId = paymentField.fieldSettings?.paymentQuantityId
    if (!quantityFieldId) {
      return 1
    }

    const quantityField = quantityFields.find(
      (field) => field.id === quantityFieldId,
    )
    if (!quantityField) {
      return 1
    }

    const quantity = quantityField.values?.[0]?.json?.number
    if (quantity === undefined || quantity === null) {
      return 1
    }

    const minValue = quantityField.fieldSettings?.minValue ?? 1
    const maxValue = quantityField.fieldSettings?.maxValue ?? 100
    if (
      !Number.isInteger(quantity) ||
      quantity < minValue ||
      quantity > maxValue
    ) {
      throw new BadRequestException(
        `Payment quantity must be an integer between ${minValue} and ${maxValue}`,
      )
    }

    return quantity
  }

  private async getExpectedChargeItems(
    application: ApplicationDto,
  ): Promise<CatalogItem[]> {
    const organizationId = application.organizationNationalId
    if (!organizationId) {
      throw new BadRequestException(
        'Application form does not have a payment organization',
      )
    }

    const paymentFields = this.getVisiblePaymentFields(application)
    if (paymentFields.length === 0) {
      throw new BadRequestException(
        'Application has no visible payment fields to charge',
      )
    }

    const catalogItems =
      await this.paymentCatalogService.getCatalog(organizationId)
    const quantityFields = this.getPaymentQuantityFields(application)

    return paymentFields.map((paymentField) => {
      const chargeItemCode = paymentField.fieldSettings?.chargeItemCode
      if (!chargeItemCode) {
        throw new BadRequestException(
          'Visible payment field is missing a charge item code',
        )
      }

      const catalogItem = catalogItems.find(
        (item) => item.chargeItemCode === chargeItemCode,
      )
      if (!catalogItem) {
        throw new BadRequestException(
          `Charge item '${chargeItemCode}' was not found in the payment catalog`,
        )
      }

      return {
        ...catalogItem,
        quantity: this.getPaymentQuantity(paymentField, quantityFields),
      }
    })
  }

  /**
   * Creates a payment charge through the Íslandis payment system. If a payment already exists
   * for the given application, returns the existing payment URL. Otherwise, creates a new
   * payment entry and generates a payment URL.
   *
   * @async
   * @param {User} user - The user initiating the payment
   * @param {string} performingOrganizationID - The ID of the organization performing the service
   * @param {BasicChargeItem[]} chargeItems - Array of items to be charged
   * @param {string} applicationId - The ID of the application associated with this payment
   * @param {ExtraData[] | undefined} extraData - Optional additional data for the payment
   * @param {string | undefined} locale - Optional locale setting ('en' or 'is') for the payment URL
   *
   * @returns {Promise<CreateChargeResult>} Object containing payment URLs and related information
   *
   * @throws {Error} If there's an error retrieving catalog charge items or creating the payment
   *
   * @remarks
   * The function performs the following steps:
   * 1. Checks for existing payment for the application
   * 2. If payment exists, returns existing payment URL
   * 3. If no payment exists, creates new payment entry and generates payment URL
   */
  async createCharge(
    user: User,
    performingOrganizationID: string,
    _catalogChargeItems: CatalogItem[],
    applicationId: string,
    extraData: ExtraData[] | undefined,
    locale?: string | undefined,
    payerNationalId?: string,
  ): Promise<CreateChargeResult> {
    const application =
      await this.applicationsService.assertUserCanAccessApplication(
        applicationId,
        user,
      )

    //1. Fetch existing payment if any
    let paymentModel = await this.findPaymentByApplicationId(applicationId)
    let paymentUrl = ''
    let expectedChargeItems: CatalogItem[]
    let organisationId: string

    if (!paymentModel) {
      expectedChargeItems = await this.getExpectedChargeItems(application)
      organisationId = this.getChargeOrganizationID(
        performingOrganizationID,
        expectedChargeItems,
      )
      // payment Model does not exist so we need to create a new one and store it in the payment model variable
      paymentModel = await this.createPaymentModel(
        expectedChargeItems,
        applicationId,
        organisationId,
      )
    } else {
      // payment model already exists so we need to check if a flow was created
      const definition = paymentModel.dataValues.definition
      if (definition) {
        paymentUrl = (definition as { paymentUrl?: string })
          .paymentUrl as string
        if (paymentUrl) {
          // payment url is set, meaning a flow was created so we can use that
          return {
            id: paymentModel.id,
            paymentUrl,
          }
        }
      }
      expectedChargeItems = await this.getExpectedChargeItems(application)
      organisationId = this.getChargeOrganizationID(
        performingOrganizationID,
        expectedChargeItems,
      )
    }
    // no model existed orpayment url was not set, meaning no flow was created so we need to create a new one
    const onUpdateUrl = new URL(this.config.paymentApiCallbackUrl)
    onUpdateUrl.pathname = '/form-payment/api-client-payment-callback'

    const { returnUrl, cancelUrl } = await this.getReturnUrls(applicationId)

    const resolvedPayerNationalId =
      payerNationalId && payerNationalId.trim().length > 0
        ? payerNationalId
        : user.nationalId

    const paymentFlowUrls =
      await this.paymentsApi.paymentFlowControllerCreatePaymentUrl({
        createPaymentFlowInput: {
          availablePaymentMethods: [
            CreatePaymentFlowInputAvailablePaymentMethodsEnum.card,
          ],
          charges: expectedChargeItems.map((chargeItem) => ({
            chargeType: chargeItem.chargeType,
            chargeItemCode: chargeItem.chargeItemCode,
            quantity: chargeItem.quantity ?? 1,
            price: chargeItem.priceAmount,
          })),
          payerNationalId: resolvedPayerNationalId,
          organisationId,
          onUpdateUrl: onUpdateUrl.toString(),
          metadata: {
            applicationId,
            paymentId: paymentModel.id,
          },
          returnUrl,
          cancelUrl,
          redirectToReturnUrlOnSuccess: true,
          extraData,
          chargeItemSubjectId: paymentModel.id.substring(0, 22), // chargeItemSubjectId has maxlength of 22 characters
        },
      })
    const paymentLocale = locale === 'en' ? 'en' : 'is'
    paymentUrl = paymentFlowUrls.urls[paymentLocale]

    const isStored = await this.storePaymentFlow(
      paymentModel,
      this.getPaymentDetails(expectedChargeItems, organisationId),
      paymentUrl,
      paymentFlowUrls.id,
      paymentLocale,
    )
    await paymentModel.reload()

    if (!isStored) {
      // Send the user to the payment url that is stored, so that there is only one
      const { paymentUrl: storedPaymentUrl } = paymentModel.definition as {
        paymentUrl?: string
      }
      if (!storedPaymentUrl) {
        throw new ConflictException(
          'The payment was changed by another request',
        )
      }
      return { id: paymentModel.id, paymentUrl: storedPaymentUrl }
    }

    // Update payment with a fixed user4 since services-payments does not need it
    await this.setUser4(applicationId, paymentModel.id, 'user4')
    this.auditPaymentCreation(user, applicationId, paymentModel.id)

    return {
      id: paymentModel.id,
      paymentUrl,
    }
  }

  private auditPaymentCreation(
    user: User,
    applicationId: string,
    paymentId: string,
  ) {
    return this.auditService.audit({
      auth: user,
      action: 'createCharge',
      resources: applicationId as string,
      meta: { applicationId, id: paymentId },
    })
  }

  private async getReturnUrls(applicationId: string) {
    const slug = await this.applicationsService.getSlugFromId(applicationId)

    const returnUrl = new URL(this.config.clientLocationOrigin)
    returnUrl.pathname = `form/${slug}/${applicationId}`
    returnUrl.search = 'done'

    const cancelUrl = new URL(this.config.clientLocationOrigin)
    cancelUrl.pathname = `form/${slug}`

    return { returnUrl: returnUrl.toString(), cancelUrl: cancelUrl.toString() }
  }

  async delete(applicationId: string, user: User) {
    const { nationalId } = user
    const applicants = await Value.findAll({
      where: {
        applicationId: applicationId,
        fieldType: 'APPLICANT',
      },
    })

    const isCurrentUser = applicants.some((applicant) => {
      const applicantNationalId = applicant.json?.nationalId
      const isLoggedInUser = applicant.json?.isLoggedInUser
      return isLoggedInUser && applicantNationalId === nationalId
    })

    // Make sure applicationId belongs to CurrentUser
    if (!isCurrentUser) {
      return
    }

    return this.paymentModel.destroy({
      where: {
        applicationId: applicationId,
      },
    })
  }
}
