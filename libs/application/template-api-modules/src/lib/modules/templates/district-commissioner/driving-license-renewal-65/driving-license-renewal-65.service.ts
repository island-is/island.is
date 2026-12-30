import { Inject, Injectable } from '@nestjs/common'
import { getValueViaPath, YES } from '@island.is/application/core'
import { coreErrorMessages } from '@island.is/application/core/messages'
import {
  ApplicationTypes,
  ApplicationWithAttachments,
} from '@island.is/application/types'
import { DrivingLicenseService } from '@island.is/api/domains/driving-license'
import { isApplicationAlreadyExists } from '@island.is/clients/driving-license'
import {
  answersHealthDeclaration,
  getFacialPhotos,
  healthDeclarationQuestions,
  needsHealthCertificate,
  Pickup,
  RLS_QUALITY_PHOTO,
  usesFakeData,
} from '@island.is/application/templates/district-commissioners/driving-license-renewal-65'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { TemplateApiError } from '@island.is/nest/problem'
import { SharedTemplateApiService } from '../../../shared'
import { AttachmentS3Service } from '../../../shared/services'
import { BaseTemplateApiService } from '../../../base-template-api.service'
import { TemplateApiModuleActionProps } from '../../../../types'
import { formatPhoneNumber } from '../../transport-authority/driving-license-submission/utils'

// RLS needs a district even for post (as in the driving-license template).
const KOPAVOGUR_DISTRICT_ID = 37

const contentTypes: Record<string, string> = {
  pdf: 'application/pdf',
  jpeg: 'image/jpeg',
  png: 'image/png',
}

const submissionFailed = (summary = coreErrorMessages.errorDataProvider) =>
  new TemplateApiError(
    { title: coreErrorMessages.failedDataProviderSubmit, summary },
    500,
  )

@Injectable()
export class DrivingLicenseRenewal65Service extends BaseTemplateApiService {
  constructor(
    @Inject(LOGGER_PROVIDER) private logger: Logger,
    private readonly sharedTemplateAPIService: SharedTemplateApiService,
    private readonly attachmentS3Service: AttachmentS3Service,
    private readonly drivingLicenseService: DrivingLicenseService,
  ) {
    super(ApplicationTypes.DRIVING_LICENSE_RENEWAL_65)
  }

  // On entry to done. A failure keeps the application in payment for a retry.
  async submitApplication({
    application,
    auth,
  }: TemplateApiModuleActionProps): Promise<{
    success: boolean
    applicationGuid: string | null
  }> {
    const { answers, externalData } = application

    // Runs even when VerifyPaymentApi fails, so check payment here too.
    const payment = await this.sharedTemplateAPIService.getPaymentStatus(
      application.id,
    )
    if (!payment?.fulfilled) {
      throw submissionFailed()
    }

    // TEMPORARY: fake data never goes to RLS (and is ignored in production).
    if (usesFakeData(answers)) {
      this.logger.info('Fake data, not sent to RLS')
      return { success: true, applicationGuid: null }
    }

    // RLS already holds its own photo, so only a Þjóðskrá photo sends ids.
    const selectedPhoto = getValueViaPath<string>(answers, 'selectLicensePhoto')
    const photos =
      getValueViaPath<
        Array<{ biometricId: string; contentSpecification: string }>
      >(externalData, 'allPhotosFromThjodskra.data.images') ?? []
    const isThjodskraPhoto =
      selectedPhoto !== RLS_QUALITY_PHOTO &&
      getFacialPhotos(externalData).some(
        (photo) => photo.biometricId === selectedPhoto,
      )

    // A district chosen before switching to post is ignored.
    const isSentByPost =
      getValueViaPath(answers, 'delivery.deliveryMethod') === Pickup.POST
    const jurisdiction = isSentByPost
      ? KOPAVOGUR_DISTRICT_ID
      : Number(getValueViaPath(answers, 'delivery.jurisdiction')) ||
        KOPAVOGUR_DISTRICT_ID

    const contentList = needsHealthCertificate(answers, externalData)
      ? await this.getHealthCertificate(application)
      : undefined

    // Sent whenever the applicant answered it (under 75).
    const healthDeclaration = answersHealthDeclaration(answers, externalData)
      ? (Object.fromEntries(
          healthDeclarationQuestions.map((question) => [
            question,
            getValueViaPath(answers, `healthDeclaration.${question}`) === YES,
          ]),
        ) as Record<typeof healthDeclarationQuestions[number], boolean>)
      : undefined

    let result
    try {
      result = await this.applyToleratingRerun(application, () =>
        this.drivingLicenseService.applyForRenewal65(auth, {
          jurisdiction,
          primaryPhoneNumber: formatPhoneNumber(
            getValueViaPath<string>(answers, 'phone') ?? '',
          ),
          studentEmail: getValueViaPath<string>(answers, 'email') ?? '',
          sendPlasticToPerson: isSentByPost,
          contentList,
          healthDeclaration,
          photoBiometricsId: isThjodskraPhoto ? selectedPhoto : null,
          signatureBiometricsId: isThjodskraPhoto
            ? photos.find((photo) => photo.contentSpecification === 'SIGNATURE')
                ?.biometricId ?? null
            : null,
        }),
      )
    } catch (e) {
      this.logger.error('RLS submission failed', { e })
      throw submissionFailed()
    }

    if (!result.success) {
      this.logger.error('RLS did not accept the renewal')
      throw submissionFailed()
    }

    return { success: true, applicationGuid: result.applicationGuid ?? null }
  }

  // RLS answers APPLICATION_ALREADY_EXISTS when it already holds this
  // renewal. That counts as success only when an earlier run of this
  // application stored RLS's guid, as in the driving-license template: without
  // one, the existing RLS application may come from somewhere else.
  private async applyToleratingRerun(
    application: ApplicationWithAttachments,
    apply: () => Promise<{ success: boolean; applicationGuid?: string | null }>,
  ) {
    try {
      return await apply()
    } catch (e) {
      const priorGuid = getValueViaPath<string>(
        application.externalData,
        'submitApplication.data.applicationGuid',
      )
      if (isApplicationAlreadyExists(e) && priorGuid) {
        this.logger.info('RLS already holds this renewal; treated as success')
        return { success: true, applicationGuid: priorGuid }
      }
      throw e
    }
  }

  private async getHealthCertificate(
    application: TemplateApiModuleActionProps['application'],
  ) {
    const files = await this.attachmentS3Service.getFiles(application, [
      'healthCertificate',
    ])
    const contentList = files
      .filter((file) => file.fileContent)
      .map((file) => {
        const extension = file.fileName.split('.').pop()?.toLowerCase() ?? ''
        const fileExtension = extension === 'jpg' ? 'jpeg' : extension
        return {
          fileName: file.fileName,
          fileExtension,
          contentType:
            contentTypes[fileExtension] ?? 'application/octet-stream',
          content: file.fileContent,
          description: 'Laeknisvottord',
        }
      })

    // Checked before payment, but S3 can still come back empty.
    if (contentList.length === 0) {
      throw submissionFailed()
    }
    return contentList
  }
}
