import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Application } from './models/application.model'
import { ApplicationMapper } from './models/application.mapper'
import { ApplicationsService } from './applications.service'
import { FileResponseDto } from './models/dto/file.response.dto'
import { ApplicationJsonDto } from './models/dto/application.json.dto'
import { FileService } from '../file/file.service'
import { LOGGER_PROVIDER, Logger } from '@island.is/logging'
import { ApplicationEvent } from './models/applicationEvent.model'
import { ApplicationEvents } from '@island.is/form-system/shared'
import { ApplicationPdfResponseDto } from './models/dto/applicationPdf.response.dto'

import { RegistrationParticipantsService } from '../registrationSlots/registrationParticipants.service'
@Injectable()
export class ApplicationsXRoadService {
  constructor(
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    @InjectModel(Application)
    private readonly applicationModel: typeof Application,
    @InjectModel(ApplicationEvent)
    private readonly applicationEventModel: typeof ApplicationEvent,
    private readonly applicationMapper: ApplicationMapper,
    private readonly applicationsService: ApplicationsService,
    private readonly fileService: FileService,
    private readonly registrationParticipantsService: RegistrationParticipantsService,
  ) {}

  async getApplication(
    id: string,
    xRoadClient: string,
  ): Promise<ApplicationJsonDto> {
    const application = await this.applicationModel.findByPk(id)

    if (!application) {
      throw new NotFoundException(`Application with id ${id} not found`)
    }

    if (application.pruned) {
      throw new NotFoundException(
        `Application with id ${id} is pruned and cannot be accessed`,
      )
    }

    const form = await this.applicationsService.getApplicationForm(
      application.formId,
      id,
      application.formSlug ?? '',
    )

    if (!form) {
      throw new NotFoundException(`Form for application id ${id} not found`)
    }

    const formOwner = form.organizationNationalId
    const { memberCode, canAccess } = this.getXRoadAccess(
      xRoadClient,
      formOwner,
    )

    if (!canAccess) {
      this.logger.warn(
        `X-Road client with member code ${memberCode} attempted to access application ${id} owned by ${formOwner}`,
      )
      throw new UnauthorizedException(
        `This application is owned by a different organization.`,
      )
    }

    const applicationDto = this.applicationMapper.mapFormToApplicationDto(
      form,
      application,
    )
    await this.registrationParticipantsService.applyParticipants(applicationDto)

    const applicationJsonDto =
      this.applicationMapper.mapApplicationDtoToApplicationJsonDto(
        applicationDto,
      )

    try {
      await this.applicationEventModel.create({
        applicationId: id,
        eventType: ApplicationEvents.APPLICATION_FETCHED,
        eventMessage: {
          is: 'Umsókn sótt',
          en: 'Application fetched',
        },
      } as ApplicationEvent)
    } catch (err) {
      this.logger.error(
        `Failed to persist APPLICATION_FETCHED event for application ${id}`,
        err,
      )
    }

    this.logger.info('form system application fetched via xroad', {
      applicationId: id,
      formId: form.id,
      formSlug: form.slug,
      isTest: application.isTest,
      organizationNationalId: form.organizationNationalId,
      xRoadClient,
      datadogEvent: 'form_system_application_fetched_xroad',
    })

    return applicationJsonDto
  }

  async getApplicationPdf(
    id: string,
    xRoadClient: string,
  ): Promise<ApplicationPdfResponseDto> {
    const application = await this.applicationModel.findByPk(id)

    if (!application || application.pruned) {
      throw new NotFoundException(`Application with id ${id} not found`)
    }

    const form = await this.applicationsService.getApplicationForm(
      application.formId,
      id,
      application.formSlug ?? '',
    )
    const formOwner = form.organizationNationalId
    const { memberCode, canAccess } = this.getXRoadAccess(
      xRoadClient,
      formOwner,
    )

    if (!canAccess) {
      this.logger.warn(
        `X-Road client with member code ${memberCode} attempted to access PDF for application ${id} owned by ${formOwner}`,
      )
      throw new UnauthorizedException(
        'This application is owned by a different organization.',
      )
    }

    const applicationDto = this.applicationMapper.mapFormToApplicationDto(
      form,
      application,
    )
    await this.registrationParticipantsService.applyParticipants(applicationDto)
    const pdf = await this.applicationsService.createApplicationPdf(
      applicationDto,
    )

    this.logger.info('form system application PDF fetched via xroad', {
      applicationId: id,
      formId: form.id,
      formSlug: form.slug,
      isTest: application.isTest,
      organizationNationalId: form.organizationNationalId,
      xRoadClient,
      datadogEvent: 'form_system_application_pdf_fetched_xroad',
    })

    return {
      base64: pdf.toString('base64'),
      filename: `${form.slug}-${id}.pdf`,
    }
  }

  async getFile(id: string, xRoadClient: string): Promise<FileResponseDto> {
    this.logger.info(
      `Fetching file with id ${id} for X-Road client ${xRoadClient}`,
    )

    let decodedId: string

    try {
      decodedId = decodeURIComponent(id)
    } catch (error) {
      if (error instanceof URIError) {
        throw new BadRequestException('Invalid application file identifier')
      }

      throw error
    }

    const applicationId = decodedId.split('/')[0]
    const application = await this.applicationModel.findByPk(applicationId)

    if (!application) {
      throw new NotFoundException(
        `Application with id ${applicationId} not found`,
      )
    }

    const form = await this.applicationsService.getApplicationForm(
      application.formId,
      applicationId,
      application.formSlug ?? '',
    )

    if (!form) {
      throw new NotFoundException(
        `Form for application id ${applicationId} not found`,
      )
    }

    const formOwner = form.organizationNationalId
    const { memberCode, canAccess } = this.getXRoadAccess(
      xRoadClient,
      formOwner,
    )

    if (!canAccess) {
      this.logger.warn(
        `X-Road client with member code ${memberCode} attempted to get file with id ${id} which belongs to application ${applicationId} owned by ${formOwner}`,
      )
      throw new UnauthorizedException(
        `This application-file is owned by a different organization.`,
      )
    }

    const fileContent = await this.fileService.getFile(decodedId)
    if (fileContent == null) {
      throw new NotFoundException(`File with id ${id} not found`)
    }

    const file = new FileResponseDto()
    file.id = decodedId
    file.file = fileContent
    file.filename = this.displayNameFromS3Key(decodedId)
    file.fileType = this.fileTypeFromS3Key(decodedId)
    file.size = Buffer.byteLength(fileContent, 'base64')
    return file
  }

  private displayNameFromS3Key = (key: string): string => {
    const lastPart = key.split('/').pop() ?? key
    const underscoreIndex = lastPart.indexOf('_')
    const fileName =
      underscoreIndex >= 0 ? lastPart.slice(underscoreIndex + 1) : lastPart

    return fileName
  }

  private fileTypeFromS3Key = (key: string): string => {
    const parts = key.split('.')
    if (parts.length < 2) return 'unknown' // no extension

    return (parts.pop() ?? '').toLowerCase()
  }

  private getXRoadAccess(
    xRoadClient: string,
    formOwner?: string,
  ): { memberCode: string; canAccess: boolean } {
    const memberCode = this.getXroadMemberCode(xRoadClient)
    return {
      memberCode,
      canAccess:
        (process.env.name === 'dev' &&
          xRoadClient.trim().startsWith('IS-DEV/') &&
          /^[0-9]{5}$/.test(memberCode)) ||
        memberCode === formOwner ||
        (memberCode === '5512201410' && formOwner === '6509142520') || // Special access rule for Sýslumenn
        (memberCode === '6404222520' && formOwner === '6504222520') || // Special access rule for Húnabyggð
        (memberCode === '5309672079' && formOwner === '5306972079'), // Special access rule for Lögreglan
    }
  }

  private getXroadMemberCode(xRoadClient: string): string {
    const parts = (xRoadClient ?? '').trim().split('/').filter(Boolean)
    if (parts.length < 4 || !parts[2]) {
      throw new BadRequestException('Invalid X-Road-Client header format')
    }
    return parts[2]
  }
}
