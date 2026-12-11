import {
  coreErrorMessages,
  getApplicationLink,
} from '@island.is/application/core'
import {
  getApplicationAnswers,
  getApplicationExternalData,
  getRenewableRights,
  isLegalDomicile,
  isOtherAddress,
  medicalCertificate,
  payment,
  prerequisites,
  wantsPlasticCard,
} from '@island.is/application/templates/aosh/machine-license-renewal'
import {
  ApplicationTypes,
  ApplicationWithAttachments,
  InstitutionNationalIds,
} from '@island.is/application/types'
import {
  FileUploadDto,
  PaymentRecievedDto,
  SeminarsClientService,
  WorkMachineLicenseDto,
  WorkMachineLicenseRenewalApplicationDto,
} from '@island.is/clients/seminars-ver'
import { FetchError } from '@island.is/clients/middlewares'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { TemplateApiError } from '@island.is/nest/problem'
import { Inject, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { NotificationsService } from '../../../../notification/notifications.service'
import { NotificationType } from '../../../../notification/notificationsTemplates'
import {
  SharedModuleConfig,
  TemplateApiModuleActionProps,
} from '../../../../types'
import { BaseTemplateApiService } from '../../../base-template-api.service'
import { AttachmentS3Service } from '../../../shared/services'
import { getConfigValue } from '../../../shared/shared.utils'

@Injectable()
export class MachineLicenseRenewalService extends BaseTemplateApiService {
  constructor(
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    private readonly seminarsClientService: SeminarsClientService,
    private readonly attachmentService: AttachmentS3Service,
    private readonly notificationsService: NotificationsService,
    private readonly configService: ConfigService<SharedModuleConfig>,
  ) {
    super(ApplicationTypes.MACHINE_LICENSE_RENEWAL)
  }

  async getWorkMachineLicense({
    auth,
    application,
  }: TemplateApiModuleActionProps): Promise<WorkMachineLicenseDto> {
    let workMachineLicense: WorkMachineLicenseDto
    try {
      workMachineLicense =
        await this.seminarsClientService.getWorkMachineLicense(
          auth,
          application.id,
        )
    } catch (error) {
      this.logger.error(
        '[machine-license-renewal.service]: Error fetching the machine license from AOSH',
        { applicationId: application.id, error },
      )
      throw new TemplateApiError(
        {
          title: coreErrorMessages.errorDataProvider,
          summary: coreErrorMessages.failedDataProvider,
        },
        400,
      )
    }

    if (!workMachineLicense.workMachineRightsDtos?.length) {
      throw new TemplateApiError(
        {
          title: prerequisites.errors.noRightsTitle,
          summary: prerequisites.errors.noRights,
        },
        400,
      )
    }

    if (
      !workMachineLicense.hasLicenseRightsToRenew ||
      !getRenewableRights(workMachineLicense).length
    ) {
      throw new TemplateApiError(
        {
          title: prerequisites.errors.noRightsToRenewTitle,
          summary: prerequisites.errors.noRightsToRenew,
        },
        400,
      )
    }

    return workMachineLicense
  }

  async submitApplication({
    auth,
    application,
  }: TemplateApiModuleActionProps): Promise<void> {
    const {
      applicantEmail,
      applicantPhoneNumber,
      deliveryAddress,
      deliveryPostalCode,
      deliveryRecipient,
    } = getApplicationAnswers(application.answers)

    const { applicantName, paymentId } = getApplicationExternalData(
      application.externalData,
    )

    const medicalCertificate = await this.getMedicalCertificate(
      application,
      'medicalCertificate',
    )

    const plasticCard = wantsPlasticCard(application.answers)

    const renewalApplication: WorkMachineLicenseRenewalApplicationDto = {
      applicationId: application.id,
      paymentId,
      email: applicantEmail,
      phoneNumber: applicantPhoneNumber,
      wouldLikePlasticCard: plasticCard,
      sendToLegalAddress: plasticCard
        ? isLegalDomicile(application.answers)
        : undefined,
      sendToAddress: isOtherAddress(application.answers)
        ? {
            address: deliveryAddress,
            postalCode: deliveryPostalCode
              ? Number(deliveryPostalCode)
              : undefined,
            addressedTo: deliveryRecipient?.trim() || applicantName,
          }
        : undefined,
      medicalCertificate,
    }

    try {
      await this.seminarsClientService.submitWorkMachineLicenseRenewalApplication(
        auth,
        application.id,
        renewalApplication,
      )
    } catch (error) {
      this.logger.error(
        '[machine-license-renewal.service]: Error submitting the renewal to AOSH',
        { applicationId: application.id, error },
      )

      if (error instanceof FetchError && error.status === 400) {
        throw new TemplateApiError(
          {
            title: coreErrorMessages.failedDataProviderSubmit,
            summary: payment.errors.applicationNotAccepted,
          },
          400,
        )
      }

      throw new TemplateApiError(
        {
          title: coreErrorMessages.defaultTemplateApiError,
          summary: coreErrorMessages.cantConnectToVer,
        },
        400,
      )
    }
  }

  async verifyPaymentReceived({
    auth,
    application,
  }: TemplateApiModuleActionProps): Promise<PaymentRecievedDto> {
    const { paymentId } = getApplicationExternalData(application.externalData)

    if (!paymentId) {
      this.logger.error(
        '[machine-license-renewal.service]: Payment id not found in external data',
        { applicationId: application.id },
      )
      throw new TemplateApiError(
        {
          title: coreErrorMessages.failedDataProviderSubmit,
          summary: coreErrorMessages.defaultTemplateApiError,
        },
        400,
      )
    }

    let paymentReceived: PaymentRecievedDto
    try {
      paymentReceived = await this.seminarsClientService.getPaymentReceived(
        auth,
        application.id,
        paymentId,
      )
    } catch (error) {
      this.logger.error(
        '[machine-license-renewal.service]: Error checking the payment with AOSH',
        { applicationId: application.id, error },
      )
      throw new TemplateApiError(
        {
          title: coreErrorMessages.failedDataProviderSubmit,
          summary: payment.errors.paymentNotReceived,
        },
        400,
      )
    }

    if (!paymentReceived.paymentRecieved) {
      throw new TemplateApiError(
        {
          title: coreErrorMessages.failedDataProviderSubmit,
          summary: payment.errors.paymentNotReceived,
        },
        400,
      )
    }

    return paymentReceived
  }

  async sendApprovedNotification({
    application,
  }: TemplateApiModuleActionProps): Promise<void> {
    await this.notificationsService.sendNotification({
      type: NotificationType.MachineLicenseRenewalApproved,
      messageParties: {
        recipient: application.applicant,
        sender: InstitutionNationalIds.VINNUEFTIRLITID,
      },
      applicationId: application.id,
    })
  }

  async sendRejectedNotification({
    application,
  }: TemplateApiModuleActionProps): Promise<void> {
    await this.notificationsService.sendNotification({
      type: NotificationType.MachineLicenseRenewalRejected,
      messageParties: {
        recipient: application.applicant,
        sender: InstitutionNationalIds.VINNUEFTIRLITID,
      },
      applicationId: application.id,
    })
  }

  async sendMedicalCertificateRequiredNotification({
    application,
  }: TemplateApiModuleActionProps): Promise<void> {
    await this.notificationsService.sendNotification({
      type: NotificationType.MachineLicenseRenewalMedicalCertificateRequired,
      messageParties: {
        recipient: application.applicant,
        sender: InstitutionNationalIds.VINNUEFTIRLITID,
      },
      applicationId: application.id,
      args: {
        applicationLink: getApplicationLink(
          application,
          getConfigValue(this.configService, 'clientLocationOrigin') as string,
        ),
      },
    })
  }

  async submitNewMedicalCertificate({
    auth,
    application,
  }: TemplateApiModuleActionProps): Promise<void> {
    const { newMedicalCertificate } = getApplicationAnswers(application.answers)

    if (newMedicalCertificate.length !== 1) {
      throw new TemplateApiError(
        {
          title: coreErrorMessages.failedDataProviderSubmit,
          summary: medicalCertificate.errors.required,
        },
        400,
      )
    }

    const certificate = await this.getMedicalCertificate(
      application,
      'newMedicalCertificate',
    )

    try {
      await this.seminarsClientService.submitWorkMachineLicenseRenewalMedicalCertificate(
        auth,
        application.id,
        certificate,
      )
    } catch (error) {
      this.logger.error(
        '[machine-license-renewal.service]: Error sending the new medical certificate to AOSH',
        { applicationId: application.id, error },
      )

      // AOSH returns 400 when the application is already approved or rejected
      // on their side, or when the request fails validation, and 404 when they
      // have no such application, for example after removing it at the end of
      // the 90 days. Retrying does not help in either case.
      if (error instanceof FetchError && [400, 404].includes(error.status)) {
        throw new TemplateApiError(
          {
            title: coreErrorMessages.failedDataProviderSubmit,
            summary: medicalCertificate.errors.notAccepted,
          },
          400,
        )
      }

      throw new TemplateApiError(
        {
          title: coreErrorMessages.defaultTemplateApiError,
          summary: coreErrorMessages.cantConnectToVer,
        },
        400,
      )
    }
  }

  private async getMedicalCertificate(
    application: ApplicationWithAttachments,
    answerKey: 'medicalCertificate' | 'newMedicalCertificate',
  ): Promise<FileUploadDto> {
    const [file] = await this.attachmentService.getFiles(application, [
      answerKey,
    ])

    if (!file?.fileContent) {
      throw new TemplateApiError(
        {
          title: coreErrorMessages.failedDataProviderSubmit,
          summary: medicalCertificate.errors.notFound,
        },
        400,
      )
    }

    return {
      content: file.fileContent,
      fileName: file.fileName,
      extension: file.fileName.split('.').pop(),
    }
  }
}
