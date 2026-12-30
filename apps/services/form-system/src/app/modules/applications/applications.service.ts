import { User } from '@island.is/auth-nest-tools'
import {
  ApplicantTypesEnum,
  applyApplicantDependencySelections,
  ApplicationEvents,
  ApplicationStatus,
  AssetTypes,
  FamilyTypes,
  FieldTypesEnum,
  FormStatus,
  isApplicantDependencyParent,
  isDependencyController,
  isDependencySelected,
  isDependencyTargetVisible,
  ListTypesEnum,
  NotificationCommands,
  SectionTypes,
  hasNationalIdValue,
  hasCurrencyValue,
  hasEmailValue,
  hasPhoneNumberValue,
  hasNumberValue,
  hasRealEstateValue,
  hasVehicleValue,
  isRealEstateField,
  isVehicleField,
  supportsMultisetPopulation,
  supportsPopulation,
  usesTransientPopulationOptions,
} from '@island.is/form-system/shared'
import { LOGGER_PROVIDER, Logger } from '@island.is/logging'
import type { Locale } from '@island.is/shared/types'
import { AuthDelegationType } from '@island.is/shared/types'
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { jwtDecode } from 'jwt-decode'
import axios from 'axios'
import * as kennitala from 'kennitala'
import pick from 'lodash/pick'
import { Op, QueryTypes, Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { calculatePruneAt } from '../../../utils/calculatePruneAt'
import { getOrganizationInfoByNationalId } from '../../../utils/organizationInfo'
import { Option } from '../../dataTypes/option.model'
import { ValueTypeFactory } from '../../dataTypes/valueTypes/valueType.factory'
import { ValueType } from '../../dataTypes/valueTypes/valueType.model'
import { Field } from '../fields/models/field.model'
import { FormCertificationType } from '../formCertificationTypes/models/formCertificationType.model'
import { Form } from '../forms/models/form.model'
import { ListItem } from '../listItems/models/listItem.model'
import { Organization } from '../organizations/models/organization.model'
import { ScreenDto } from '../screens/models/dto/screen.dto'
import { ValidationErrorDto } from '../screens/models/dto/validationError.dto'
import { Screen } from '../screens/models/screen.model'
import { SectionDto } from '../sections/models/dto/section.dto'
import { Section } from '../sections/models/section.model'
import { NotifyService } from '../services/notify.service'
import { ServiceManager } from '../services/service.manager'
import { ApplicationMapper } from './models/application.mapper'
import { Application } from './models/application.model'
import { ApplicationEvent } from './models/applicationEvent.model'
import { ApplicationAdminResponseDto } from './models/dto/admin/applicationAdminResponse.dto'
import { ApplicationStatisticsDto } from './models/dto/admin/applicationStatistics.dto'
import { ApplicationTypeDto } from './models/dto/admin/applicationType.dto'
import { InstitutionDto } from './models/dto/admin/institution.dto'
import { ApplicationDto } from './models/dto/application.dto'
import { ApplicationResponseDto } from './models/dto/application.response.dto'
import { MyPagesApplicationResponseDto } from './models/dto/myPagesApplication.response.dto'
import { NotificationDto } from './models/dto/notification.dto'
import { NotificationResponseDto } from './models/dto/notification.response.dto'
import { SubmitApplicationResponseDto } from './models/dto/submitApplication.response.dto'
import { SubmitScreenDto } from './models/dto/submitScreen.dto'
import { UpdateApplicationDto } from './models/dto/updateApplication.dto'
import { Value } from './models/value.model'
import { escapeLike } from './utils/escapeLike'
import { DataFromUrlResDto } from './models/dto/dataFromUrl.response.dto'
import { DataFromUrlReqDto } from './models/dto/dataFromUrl.request.dto'
import { Payment } from '../payment/payment.model'
import { buildApplicationPdf } from '../../../utils/applicationPdf'
import { getOrganizationLogoUrl } from '../../../utils/organizationLogo'
import { ApplicationPdfResponseDto } from './models/dto/applicationPdf.response.dto'
import { FileService } from '../file/file.service'
import {
  RegistrationFieldSubmitInfo,
  RegistrationParticipantsService,
} from '../registrationSlots/registrationParticipants.service'
import { getApplicationFiles } from '../../../utils/applicationFiles'
import { getLocalPopulationMock, parsePopulation } from './population'
import { DisplayMetadataDto } from './models/dto/displayMetadata.dto'

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectModel(Application)
    private readonly applicationModel: typeof Application,
    @InjectModel(Value)
    private readonly valueModel: typeof Value,
    @InjectModel(Form)
    private readonly formModel: typeof Form,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(ApplicationEvent)
    private readonly applicationEventModel: typeof ApplicationEvent,
    @InjectModel(Field)
    private readonly fieldModel: typeof Field,
    @InjectModel(Payment)
    private readonly paymentModel: typeof Payment,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    private readonly applicationMapper: ApplicationMapper,
    private readonly serviceManager: ServiceManager,
    private readonly notifyService: NotifyService,
    private readonly sequelize: Sequelize,
    private readonly fileService: FileService,
    private readonly registrationParticipantsService: RegistrationParticipantsService,
  ) {}

  private isFakeUserAllowed(form: Form, user: User | null): boolean {
    if (
      process.env.name !== 'prod' ||
      form.status !== FormStatus.PUBLISHED ||
      !user
    ) {
      return true
    }

    const { idp } = jwtDecode<{ idp?: string }>(
      user.authorization.replace(/^Bearer /i, ''),
    )
    return idp !== 'gervimadur'
  }

  async create(slug: string, user: User): Promise<ApplicationResponseDto> {
    const form: Form = await this.getForm(slug)

    if (!form) {
      throw new NotFoundException(`Form with slug '${slug}' not found`)
    }

    if (!this.isFakeUserAllowed(form, user)) {
      const responseDto = new ApplicationResponseDto()
      responseDto.isLoginTypeAllowed = false
      return responseDto
    }

    if (form.isInaccessible) {
      const responseDto = new ApplicationResponseDto()
      responseDto.isInaccessible = true
      return responseDto
    }

    const allowedLoginTypes = await this.getAllowedLoginTypes(form)

    const loginTypes = await this.getLoginTypes(user)
    if (!this.isLoginAllowed(loginTypes, allowedLoginTypes)) {
      const responseDto = new ApplicationResponseDto()
      responseDto.isLoginTypeAllowed = false
      return responseDto
    }

    const hasRequiredDelegation = this.hasDelegation(user, form.delegations)
    if (!hasRequiredDelegation) {
      const responseDto = new ApplicationResponseDto()
      responseDto.hasRequiredDelegation = false
      return responseDto
    }

    let newApplicationId = ''

    const nationalId = user.nationalId
    const actorNationalId = user.actor?.nationalId || user.nationalId

    try {
      await this.sequelize.transaction(async (transaction) => {
        const lockedForm = await this.formModel.findByPk(form.id, {
          transaction,
          lock: Transaction.LOCK.UPDATE,
        })
        if (!lockedForm) {
          throw new NotFoundException(`Form with id '${form.id}' not found`)
        }
        if (
          lockedForm.isInaccessible ||
          lockedForm.status === FormStatus.ARCHIVED
        ) {
          throw new ForbiddenException(
            `Form with id '${form.id}' is inaccessible`,
          )
        }
        if (lockedForm.status !== form.status) {
          throw new ConflictException(
            `Form with id '${form.id}' has changed status. Please try again.`,
          )
        }

        const newApplication: Application = await this.applicationModel.create(
          {
            formId: form.id,
            organizationId: form.organizationId,
            isTest: lockedForm.status !== FormStatus.PUBLISHED,
            dependencies:
              form.dependencies &&
              applyApplicantDependencySelections(form.dependencies, loginTypes),
            status: ApplicationStatus.DRAFT,
            nationalId,
            actorNationalId,
            draftTotalSteps: form.draftTotalSteps,
            pruneAt: calculatePruneAt(form.draftDaysToLive),
          } as Application,
          { transaction },
        )

        await this.applicationEventModel.create(
          {
            applicationId: newApplication.id,
            eventType: ApplicationEvents.APPLICATION_CREATED,
            eventMessage: { is: 'Umsókn hafin', en: 'Application created' },
          } as ApplicationEvent,
          { transaction },
        )

        await Promise.all(
          form.sections.map((section) =>
            Promise.all(
              section.screens?.map((screen) =>
                Promise.all(
                  screen.fields?.map(async (field) => {
                    if (
                      field.fieldType === FieldTypesEnum.APPLICANT &&
                      field.fieldSettings?.applicantType &&
                      !loginTypes.includes(field.fieldSettings.applicantType)
                    ) {
                      return
                    }
                    const valueJson =
                      ValueTypeFactory.getClass(
                        field.fieldType,
                        new ValueType(),
                        field.fieldSettings ?? {},
                      ) ?? {}
                    if (
                      field.fieldType === FieldTypesEnum.CHECKBOX &&
                      field.fieldSettings?.isCheckboxGroup
                    ) {
                      return Promise.all(
                        (field.list ?? []).map((item, order) =>
                          this.valueModel.create(
                            {
                              fieldId: field.id,
                              fieldType: field.fieldType,
                              applicationId: newApplication.id,
                              order,
                              json: {
                                checkboxValue: item.isSelected ?? false,
                                value: item.value,
                              },
                            } as Value,
                            { transaction },
                          ),
                        ),
                      )
                    }
                    if (field.fieldType === FieldTypesEnum.APPLICANT) {
                      const type = field.fieldSettings?.applicantType
                      if (type === ApplicantTypesEnum.INDIVIDUAL) {
                        valueJson['nationalId'] = nationalId
                        valueJson['isLoggedInUser'] = true
                        valueJson['applicantType'] = type
                      } else if (
                        type ===
                          ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL ||
                        type ===
                          ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_LEGAL_ENTITY ||
                        type ===
                          ApplicantTypesEnum.INDIVIDUAL_WITH_PROCURATION ||
                        type === ApplicantTypesEnum.LEGAL_GUARDIAN
                      ) {
                        valueJson['nationalId'] = user.actor?.nationalId || ''
                        valueJson['isLoggedInUser'] = true
                        valueJson['applicantType'] = type
                      } else if (
                        type === ApplicantTypesEnum.LEGAL_ENTITY ||
                        type ===
                          ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER ||
                        type ===
                          ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION ||
                        type === ApplicantTypesEnum.WARD_OF_LEGAL_GUARDIAN
                      ) {
                        valueJson['nationalId'] = user.nationalId
                        valueJson['applicantType'] = type
                      }
                    }
                    return this.valueModel.create(
                      {
                        fieldId: field.id,
                        fieldType: field.fieldType,
                        applicationId: newApplication.id,
                        json: valueJson,
                      } as Value,
                      { transaction },
                    )
                  }) || [],
                ),
              ) || [],
            ),
          ),
        )

        newApplicationId = newApplication.id
      })
    } catch (error) {
      this.logger.error('Error creating application', error)

      throw error
    }

    const applicationDto = await this.getApplication(newApplicationId, '', null)

    return applicationDto
  }

  async update(
    id: string,
    updateApplicationDto: UpdateApplicationDto,
    user: User,
  ): Promise<void> {
    const application = await this.applicationModel.findByPk(id, {
      include: [{ model: Value, as: 'values' }],
    })

    if (!application) {
      throw new NotFoundException(`Application with id '${id}' not found`)
    }

    const form = await this.formModel.findByPk(application.formId, {
      include: [{ model: Section, as: 'sections' }],
    })

    if (!form) {
      throw new NotFoundException(
        `Form with id '${application.formId}' not found`,
      )
    }

    if (form.isInaccessible || form.status === FormStatus.ARCHIVED) {
      throw new ForbiddenException(`Form with id '${form.id}' is inaccessible`)
    }

    const loginTypes = await this.getLoginTypes(user)
    const hasRequiredDelegation = this.hasDelegation(user, form.delegations)
    if (
      !this.doesUserMatchApplication(application, user) ||
      !hasRequiredDelegation
    ) {
      throw new ForbiddenException(
        `User does not have permission to update application '${id}'`,
      )
    }

    if (updateApplicationDto.completed) {
      const completedToRemove = updateApplicationDto.completed ?? []

      application.completed = (application.completed ?? []).filter(
        (completedId) => !completedToRemove.includes(completedId),
      )

      let draftFinishedSteps = 0

      for (const section of form.sections.filter(
        (s) =>
          s.sectionType === SectionTypes.INPUT ||
          s.sectionType === SectionTypes.PARTIES,
      ) || []) {
        if (section.id && application.completed.includes(section.id)) {
          draftFinishedSteps = draftFinishedSteps + 1
        }
      }

      application.draftFinishedSteps = draftFinishedSteps
    }

    if (updateApplicationDto.dependencies) {
      const applicantDependencies = (application.dependencies ?? []).filter(
        ({ parentProp }) => isApplicantDependencyParent(parentProp),
      )
      application.dependencies = [
        ...updateApplicationDto.dependencies.filter(
          ({ parentProp }) => !isApplicantDependencyParent(parentProp),
        ),
        ...applyApplicantDependencySelections(
          applicantDependencies,
          loginTypes,
        ),
      ]
    }

    await application.save()
  }

  async getSlugFromId(applicationId: string): Promise<string> {
    const application = await this.applicationModel.findByPk(applicationId)
    if (!application) {
      throw new NotFoundException(
        `Application with id '${applicationId}' not found`,
      )
    }
    const form = await this.formModel.findByPk(application.formId)
    if (!form) {
      throw new NotFoundException(
        `Form with id '${application.formId}' not found`,
      )
    }
    if (!form.slug) {
      throw new NotFoundException(
        `Slug for form with id '${form.id}' not found`,
      )
    }
    return form.slug
  }

  async submit(
    id: string,
    user?: User,
    locale?: Locale,
  ): Promise<SubmitApplicationResponseDto> {
    return this.sequelize.transaction((transaction) =>
      this.submitLocked(id, user, transaction, locale),
    )
  }

  private async submitLocked(
    id: string,
    user: User | undefined,
    transaction: Transaction,
    locale: Locale = 'is',
  ): Promise<SubmitApplicationResponseDto> {
    const application = await this.applicationModel.findByPk(id, {
      transaction,
      lock: Transaction.LOCK.UPDATE,
    })

    if (!application) {
      throw new NotFoundException(`Application with id '${id}' not found.`)
    }

    if (application.status !== ApplicationStatus.DRAFT) {
      throw new ConflictException(`Application with id '${id}' is not a draft.`)
    }

    const form = await this.formModel.findByPk(application.formId, {
      transaction,
    })

    if (!form) {
      throw new NotFoundException(
        `Form with id '${application.formId}' not found.`,
      )
    }

    if (form.isInaccessible || form.status === FormStatus.ARCHIVED) {
      throw new ForbiddenException(`Form with id '${form.id}' is inaccessible`)
    }

    if (user) {
      const loginTypes = await this.getLoginTypes(user)
      const hasRequiredDelegation = this.hasDelegation(user, form.delegations)
      if (
        !this.doesUserMatchApplication(application, user) ||
        !hasRequiredDelegation
      ) {
        throw new ForbiddenException(
          `User does not have permission to submit application '${id}'`,
        )
      }
    }

    const applicationResponseDto = await this.getApplication(
      id,
      '',
      null,
      transaction,
    )

    if (!applicationResponseDto.application) {
      throw new NotFoundException(`Application DTO with id '${id}' not found.`)
    }

    const applicationDto = applicationResponseDto.application

    let paymentIsValid = false

    if (form.hasPayment === true) {
      const paymentSection = (applicationDto.sections ?? []).find(
        (s) => s.sectionType === SectionTypes.PAYMENT,
      )

      const hasVisiblePayment =
        !!paymentSection &&
        paymentSection.isHidden === false &&
        (paymentSection.screens ?? []).some(
          (screen) =>
            screen.isHidden === false &&
            (screen.fields ?? []).some(
              (field) =>
                field.fieldType === FieldTypesEnum.PAYMENT &&
                field.isHidden === false,
            ),
        )

      if (hasVisiblePayment) {
        const payment = await this.paymentModel.findOne({
          where: { applicationId: id, fulfilled: true },
        })
        if (!payment) {
          throw new ForbiddenException(
            `Payment not fulfilled for application '${id}'`,
          )
        }
        paymentIsValid = true
        const definition = payment.definition
        if (
          !user &&
          definition &&
          'locale' in definition &&
          (definition.locale === 'is' || definition.locale === 'en')
        ) {
          locale = definition.locale
        }
      }
    }

    if (!user && !paymentIsValid) {
      throw new ForbiddenException(
        `Submitting application '${id}' without user context is only allowed when a visible payment exists and has been fulfilled.`,
      )
    }

    const registrationPlan =
      await this.registrationParticipantsService.prepareSubmit(
        application.id,
        this.getRegistrationFields(applicationDto),
        transaction,
      )
    if (registrationPlan.validationError) {
      const responseDto = new SubmitApplicationResponseDto()
      responseDto.submissionFailed = true
      responseDto.validationError = registrationPlan.validationError
      return responseDto
    }
    await this.registrationParticipantsService.applyParticipants(
      applicationDto,
      transaction,
      registrationPlan.statuses,
    )

    applicationDto.submittedAt = new Date()
    applicationDto.status = ApplicationStatus.COMPLETED
    const applicationEvent = await this.applicationEventModel.create(
      {
        applicationId: application.id,
        eventType: ApplicationEvents.APPLICATION_SUBMITTED,
        eventMessage: {
          is: 'Umsókn móttekin',
          en: 'Application submitted',
        },
      } as ApplicationEvent,
      { transaction },
    )
    if (!applicationDto.events) {
      applicationDto.events = []
    }
    applicationDto.events.push(applicationEvent)

    let zendeskInstance = ''
    let zendeskBrandId = ''
    if (applicationDto.submissionServiceUrl === 'zendesk') {
      const organization = await this.organizationModel.findByPk(
        application.organizationId,
      )
      if (!organization) {
        throw new NotFoundException(
          `Organization with id '${application.organizationId}' not found.`,
        )
      }
      zendeskInstance = organization.zendeskInstance ?? ''
      zendeskBrandId = form.zendeskBrandId ?? ''
    }

    // Keep the row locked through sending and saving so archiving rechecks its status.
    const success = await this.serviceManager.send(
      applicationDto,
      zendeskInstance,
      zendeskBrandId,
      locale,
    )

    if (success) {
      await registrationPlan.finalize()
      application.status = applicationDto.status
      application.submittedAt = applicationDto.submittedAt
      application.pruneAt = calculatePruneAt(form.submissionDaysToLive)
      await application.save({ transaction })
      this.logger.info('form system application submitted', {
        applicationId: application.id,
        formId: form.id,
        formSlug: form.slug,
        organizationNationalId: applicationDto.organizationNationalId,
        isTest: application.isTest,
        submittedWithPayment: !user,
        datadogEvent: 'form_system_application_submitted',
      })
    } else {
      await applicationEvent.destroy({ transaction })
    }

    const submitResponseDto = new SubmitApplicationResponseDto()
    submitResponseDto.submissionFailed = !success
    if (!success) {
      submitResponseDto.validationError = {
        hasError: true,
        title: { is: 'Villa við innsendingu', en: 'Error submitting' },
        message: {
          is: 'Ekki tókst að senda inn umsóknina, reyndu aftur síðar eða sendu póst á island@island.is',
          en: 'The application could not be submitted. Please try again later or send an email to island@island.is',
        },
      }
    }

    return submitResponseDto
  }

  private getRegistrationFields(
    applicationDto: ApplicationDto,
  ): RegistrationFieldSubmitInfo[] {
    return (applicationDto.sections ?? []).flatMap((section) =>
      (section.screens ?? []).flatMap((screen) =>
        (screen.fields ?? [])
          .filter((field) => field.fieldType === FieldTypesEnum.REGISTRATION)
          .map((field) => ({
            id: field.id,
            isRequired: field.isRequired,
            isVisible: !section.isHidden && !screen.isHidden && !field.isHidden,
          })),
      ),
    )
  }

  async findAllByOrganization(
    organizationNationalId: string,
    page: number,
    limit: number,
    isTest: boolean,
  ): Promise<ApplicationResponseDto> {
    const organization = await this.organizationModel.findOne({
      where: { nationalId: organizationNationalId },
      attributes: ['id'],
    })

    const organizationId = organization?.id

    const offset = (page - 1) * limit
    const { count: total, rows: data } =
      await this.applicationModel.findAndCountAll({
        where: { organizationId: organizationId, isTest: isTest },
        limit,
        offset,
        include: [
          {
            model: ApplicationEvent,
            as: 'events',
          },
          {
            model: Value,
            as: 'files',
            where: { fieldType: FieldTypesEnum.FILE },
          },
        ],
        order: [
          [{ model: ApplicationEvent, as: 'events' }, 'created', 'ASC'],
          [{ model: Value, as: 'files' }, 'created', 'ASC'],
        ],
      })

    const applicationMinimalDtos = await Promise.all(
      data.map(async (application) => {
        const form = await this.formModel.findByPk(application.formId)
        return this.applicationMapper.mapApplicationToApplicationMinimalDto(
          application,
          form,
        )
      }),
    )

    const applicationResponseDto = new ApplicationResponseDto()
    applicationResponseDto.applications = applicationMinimalDtos
    applicationResponseDto.total = total
    applicationResponseDto.organizations = await this.organizationModel
      .findAll({
        attributes: ['nationalId'],
      })
      .then((organizations) =>
        organizations.map(
          (org) =>
            ({
              value: org.nationalId,
              label: '',
              isSelected: org.nationalId === organizationNationalId,
            } as Option),
        ),
      )
    return applicationResponseDto
  }

  async getApplication(
    applicationId: string,
    slug: string,
    user: User | null,
    transaction?: Transaction,
  ): Promise<ApplicationResponseDto> {
    try {
      const application = await this.applicationModel.findOne({
        transaction,
        where: { id: applicationId },
        include: [
          {
            model: ApplicationEvent,
            as: 'events',
          },
          {
            model: Value,
            as: 'values',
          },
        ],
        order: [[{ model: ApplicationEvent, as: 'events' }, 'created', 'ASC']],
      })

      if (!application) {
        throw new NotFoundException(
          `Application with id '${applicationId}' not found`,
        )
      }

      const form = await this.getApplicationForm(
        application.formId,
        applicationId,
        slug,
        transaction,
      )

      if (!this.isFakeUserAllowed(form, user)) {
        const responseDto = new ApplicationResponseDto()
        responseDto.isLoginTypeAllowed = false
        return responseDto
      }

      if (form.isInaccessible || form.status === FormStatus.ARCHIVED) {
        const responseDto = new ApplicationResponseDto()
        responseDto.isInaccessible = true
        return responseDto
      }

      const allowedLoginTypes = await this.getAllowedLoginTypes(form)
      const loginTypes = user ? await this.getLoginTypes(user) : undefined
      if (user) {
        if (
          !loginTypes ||
          !this.isLoginAllowed(loginTypes, allowedLoginTypes) ||
          !this.doesUserMatchApplication(application, user)
        ) {
          const responseDto = new ApplicationResponseDto()
          responseDto.isLoginTypeAllowed = false
          return responseDto
        }

        const hasRequiredDelegation = this.hasDelegation(user, form.delegations)
        if (!hasRequiredDelegation) {
          const responseDto = new ApplicationResponseDto()
          responseDto.hasRequiredDelegation = false
          return responseDto
        }
      }

      const applicationDto = this.applicationMapper.mapFormToApplicationDto(
        form,
        application,
        loginTypes,
      )
      await this.registrationParticipantsService.applyParticipants(
        applicationDto,
        transaction,
      )

      applicationDto.organizationName = form.organizationDisplayName
      const responseDto = new ApplicationResponseDto()
      responseDto.application = applicationDto
      responseDto.isLoginTypeAllowed = true
      responseDto.isInaccessible = form.isInaccessible
      responseDto.validateEligibility =
        form.submissionServiceUrl !== 'zendesk' && form.validateEligibility
      responseDto.enableApplicationPdfDownload =
        form.enableApplicationPdfDownload

      return responseDto
    } catch (error) {
      if (error instanceof HttpException) {
        this.logger.warn(
          `getApplication failed with ${error.getStatus()} for application '${applicationId}'`,
        )
        throw error
      }

      this.logger.error(
        `Unexpected error getting application '${applicationId}'`,
        error,
      )
      throw new InternalServerErrorException(
        `Unexpected error while getting application '${applicationId}'`,
      )
    }
  }

  async findAllBySlugAndUser(
    slug: string,
    user: User,
  ): Promise<ApplicationResponseDto> {
    const form: Form = await this.getForm(slug)

    if (!form) {
      throw new NotFoundException(`Form with slug '${slug}' not found`)
    }

    if (!this.isFakeUserAllowed(form, user)) {
      const responseDto = new ApplicationResponseDto()
      responseDto.isLoginTypeAllowed = false
      return responseDto
    }

    if (form.isInaccessible) {
      const responseDto = new ApplicationResponseDto()
      responseDto.isInaccessible = true
      return responseDto
    }

    const allowedLoginTypes = await this.getAllowedLoginTypes(form)

    const loginTypes = await this.getLoginTypes(user)
    if (!this.isLoginAllowed(loginTypes, allowedLoginTypes)) {
      const responseDto = new ApplicationResponseDto()
      responseDto.isLoginTypeAllowed = false
      return responseDto
    }

    const hasRequiredDelegation = this.hasDelegation(user, form.delegations)
    if (!hasRequiredDelegation) {
      const responseDto = new ApplicationResponseDto()
      responseDto.hasRequiredDelegation = false
      return responseDto
    }

    const existingApplications = await this.findAllByUserAndForm(
      user,
      form.id,
      slug,
    )
    const responseDto = new ApplicationResponseDto()
    responseDto.applications = existingApplications
    responseDto.isLoginTypeAllowed = true
    responseDto.isInaccessible = form.isInaccessible
    return responseDto
  }

  async getApplicationPdf(
    applicationId: string,
    slug: string,
    user: User,
    locale: Locale = 'is',
  ): Promise<ApplicationPdfResponseDto> {
    const response = await this.getApplication(applicationId, slug, user)

    if (
      response.isInaccessible ||
      response.isLoginTypeAllowed === false ||
      response.hasRequiredDelegation === false ||
      !response.application
    ) {
      throw new NotFoundException(
        `Application with id '${applicationId}' not found`,
      )
    }

    if (!response.enableApplicationPdfDownload) {
      throw new ForbiddenException(
        'PDF download is not enabled for this application',
      )
    }

    if (response.application.status !== ApplicationStatus.COMPLETED) {
      throw new BadRequestException(
        'PDF download is only available for completed applications',
      )
    }

    const pdf = await this.createApplicationPdf(response.application, locale)
    return {
      base64: pdf.toString('base64'),
      filename: `${slug}-${applicationId}.pdf`,
    }
  }

  async createApplicationPdf(
    application: ApplicationDto,
    locale: Locale = 'is',
  ): Promise<Buffer> {
    const organization = application.organizationNationalId
      ? await this.organizationModel.findOne({
          where: { nationalId: application.organizationNationalId },
        })
      : null
    if (application.organizationNationalId && !organization) {
      throw new NotFoundException(
        `Organization with nationalId ${application.organizationNationalId} not found`,
      )
    }
    const logoUrl = organization?.logo?.is
    let logo: Buffer | undefined

    if (logoUrl) {
      const url = getOrganizationLogoUrl(logoUrl)
      url.searchParams.set('fm', 'png')
      url.searchParams.set('w', '240')
      url.searchParams.set('h', '120')
      url.searchParams.set('fit', 'pad')
      try {
        const response = await axios.get<ArrayBuffer>(url.toString(), {
          responseType: 'arraybuffer',
          timeout: 10000,
          maxContentLength: 5 * 1024 * 1024,
          maxRedirects: 0,
        })
        logo = Buffer.from(response.data)
      } catch (error) {
        this.logger.warn('Failed to download organization logo for PDF', {
          applicationId: application.id,
          error,
        })
      }
    }

    return buildApplicationPdf(application, locale, logo)
  }

  async findAllByNationalId(
    locale: Locale,
    user: User,
  ): Promise<MyPagesApplicationResponseDto[]> {
    const applications = await this.applicationModel.findAll({
      where: {
        nationalId: user.nationalId,
        actorNationalId: user.actor?.nationalId || user.nationalId,
        pruned: false,
        isTest: false,
      },
      include: [
        { model: Value, as: 'values' },
        { model: ApplicationEvent, as: 'events' },
      ],
    })

    const loginTypes = await this.getLoginTypes(user)
    const applicationsByUser = await this.getApplicationsByUser(
      applications,
      user,
      loginTypes,
    )

    for (const app of applicationsByUser) {
      const form = await this.formModel.findByPk(app.formId)
      if (form && form.name) {
        app.formName = locale === 'is' ? form.name.is : form.name.en
      }
      if (form && form.slug) {
        app.formSlug = form.slug
      }
      if (app.status === ApplicationStatus.DRAFT) {
        app.tagLabel = locale === 'is' ? 'Í vinnslu' : 'In progress'
        app.tagVariant = 'blue'
      }
      if (app.status === ApplicationStatus.COMPLETED) {
        app.tagLabel = locale === 'is' ? 'Innsend' : 'Completed'
        app.tagVariant = 'mint'
      }

      const organizationInfo = getOrganizationInfoByNationalId(
        form?.organizationNationalId ?? '',
      )

      app.orgSlug = organizationInfo?.slug
      app.orgContentfulId = organizationInfo?.contentfulId
    }

    const mappedApplications =
      await this.applicationMapper.mapApplicationsToMyPagesApplications(
        applicationsByUser,
        locale,
      )

    return mappedApplications
  }

  private async findAllByUserAndForm(
    user: User,
    formId: string,
    slug: string,
  ): Promise<ApplicationDto[]> {
    const applications = await this.applicationModel.findAll({
      where: {
        nationalId: user.nationalId,
        actorNationalId: user.actor?.nationalId || user.nationalId,
        formId,
        status: { [Op.in]: [ApplicationStatus.DRAFT] },
        pruned: false,
      },
      include: [{ model: Value, as: 'values' }],
    })
    const loginTypes = await this.getLoginTypes(user)
    const applicationsByUser = await this.getApplicationsByUser(
      applications,
      user,
      loginTypes,
    )

    const applicationDtos: ApplicationDto[] = []

    for (const application of applicationsByUser) {
      const applicationResponseDto = await this.getApplication(
        application.id,
        slug,
        null,
      )
      if (!applicationResponseDto.application) {
        throw new NotFoundException(
          `Application DTO with id '${application.id}' not found.`,
        )
      }
      const applicationDto = applicationResponseDto.application
      applicationDtos.push(applicationDto)
    }

    return applicationDtos
  }

  private async getAllowedLoginTypes(form: Form): Promise<string[]> {
    const result: string[] = []

    const partySection = form.sections.find(
      (section) => section.sectionType === SectionTypes.PARTIES,
    )

    if (!partySection) {
      throw new NotFoundException(
        `Party section not found in form with id '${form.id}'`,
      )
    }

    for (const screen of partySection.screens ?? []) {
      for (const field of screen.fields ?? []) {
        const applicantType = field?.fieldSettings?.applicantType
        if (applicantType) {
          result.push(applicantType)
        }
      }
    }

    return result
  }

  private isLoginAllowed(
    loginTypes: string[],
    allowedLoginTypes: string[],
  ): boolean {
    return (
      loginTypes.length > 0 &&
      loginTypes.every((type) => allowedLoginTypes.includes(type))
    )
  }

  private hasDelegation(user: User, delegations: string[]): boolean {
    const userDelegationTypes = user.delegationType ?? []

    if (
      userDelegationTypes.includes(AuthDelegationType.ProcurationHolder) ||
      userDelegationTypes.includes(AuthDelegationType.GeneralMandate) ||
      userDelegationTypes.includes(AuthDelegationType.LegalGuardian)
    ) {
      return true
    }

    if (userDelegationTypes.includes(AuthDelegationType.Custom)) {
      return delegations.some((delegation) => user.scope?.includes(delegation))
    }

    return true
  }

  private doesUserMatchApplication(
    application: Application,
    user: User,
  ): boolean {
    return (
      application.nationalId === user.nationalId &&
      application.actorNationalId ===
        (user.actor?.nationalId ?? user.nationalId)
    )
  }

  private async getApplicationsByUser(
    applications: Application[],
    user: User,
    loginTypes: string[],
  ): Promise<Application[]> {
    const filteredApplications: Application[] = []

    for (const application of applications) {
      if (this.doesUserMatchApplication(application, user)) {
        filteredApplications.push(application)
      }
    }
    return filteredApplications
  }

  public async getApplicationForm(
    formId: string,
    applicationId: string,
    slug: string,
    transaction?: Transaction,
  ): Promise<Form> {
    const form = await this.formModel.findOne({
      transaction,
      where: { id: formId },
      include: [
        {
          model: Section,
          as: 'sections',
          include: [
            {
              model: Screen,
              as: 'screens',
              include: [
                {
                  model: Field,
                  as: 'fields',
                  include: [
                    {
                      model: ListItem,
                      as: 'list',
                    },
                    {
                      model: Value,
                      as: 'values',
                      required: false,
                      where: {
                        applicationId: applicationId,
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          model: FormCertificationType,
          as: 'formCertificationTypes',
        },
      ],
      order: [
        [{ model: Section, as: 'sections' }, 'displayOrder', 'ASC'],
        [
          { model: Section, as: 'sections' },
          { model: Screen, as: 'screens' },
          'displayOrder',
          'ASC',
        ],
        [
          { model: Section, as: 'sections' },
          { model: Screen, as: 'screens' },
          { model: Field, as: 'fields' },
          'displayOrder',
          'ASC',
        ],
        [
          { model: Section, as: 'sections' },
          { model: Screen, as: 'screens' },
          { model: Field, as: 'fields' },
          { model: ListItem, as: 'list' },
          'displayOrder',
          'ASC',
        ],
        [
          { model: Section, as: 'sections' },
          { model: Screen, as: 'screens' },
          { model: Field, as: 'fields' },
          { model: Value, as: 'values' },
          'order',
          'ASC',
        ],
      ],
    })

    if (!form) {
      throw new NotFoundException(`Form with id '${formId}' not found`)
    }

    if (slug && form.slug !== slug) {
      throw new NotFoundException(
        `Form with slug '${slug}' not found for application '${applicationId}'`,
      )
    }

    for (const section of form.sections ?? []) {
      for (const screen of section.screens ?? []) {
        screen.fields = screen.fields?.filter(
          (field) =>
            (field.values?.length ?? 0) > 0 ||
            field.fieldSettings?.shouldPopulate === true ||
            (field.fieldType === FieldTypesEnum.FAMILY &&
              field.fieldSettings?.familyType === FamilyTypes.CHILD),
        )
      }
    }

    return form
  }

  private async getForm(slug: string): Promise<Form> {
    const form = await this.formModel.findOne({
      where: { slug: slug },
      include: [
        {
          model: Section,
          as: 'sections',
          include: [
            {
              model: Screen,
              as: 'screens',
              include: [
                {
                  model: Field,
                  as: 'fields',
                  include: [
                    {
                      model: ListItem,
                      as: 'list',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      order: [
        [{ model: Section, as: 'sections' }, 'displayOrder', 'ASC'],
        [
          { model: Section, as: 'sections' },
          { model: Screen, as: 'screens' },
          'displayOrder',
          'ASC',
        ],
        [
          { model: Section, as: 'sections' },
          { model: Screen, as: 'screens' },
          { model: Field, as: 'fields' },
          'displayOrder',
          'ASC',
        ],
        [
          { model: Section, as: 'sections' },
          { model: Screen, as: 'screens' },
          { model: Field, as: 'fields' },
          { model: ListItem, as: 'list' },
          'displayOrder',
          'ASC',
        ],
      ],
    })

    if (!form) {
      throw new NotFoundException(`Form with slug '${slug}' not found`)
    }

    return form
  }

  async saveScreen(
    submitScreenDto: SubmitScreenDto,
    user: User,
  ): Promise<void> {
    const {
      applicationId,
      screenId: currentScreenId = '',
      sectionId: currentSectionId = '',
      sections: submittedSections,
    } = submitScreenDto

    const application = await this.applicationModel.findByPk(applicationId, {
      include: [{ model: Value, as: 'values' }],
    })

    if (!application) {
      throw new NotFoundException(
        `Application with id '${applicationId}' not found`,
      )
    }

    const form = await this.formModel.findByPk(application.formId)

    if (!form) {
      throw new NotFoundException(
        `Form with id '${application.formId}' not found`,
      )
    }

    if (form.isInaccessible || form.status === FormStatus.ARCHIVED) {
      throw new ForbiddenException(`Form with id '${form.id}' is inaccessible`)
    }

    const loginTypes = await this.getLoginTypes(user)
    const hasRequiredDelegation = this.hasDelegation(user, form.delegations)
    if (
      !this.doesUserMatchApplication(application, user) ||
      !hasRequiredDelegation
    ) {
      throw new ForbiddenException(
        `User does not have permission to save screen for application '${applicationId}'`,
      )
    }

    const applicantDependencies = applyApplicantDependencySelections(
      (application.dependencies ?? []).filter(({ parentProp }) =>
        isApplicantDependencyParent(parentProp),
      ),
      loginTypes,
    )
    const hiddenForLogin = (id: string) =>
      !isDependencyTargetVisible(
        applicantDependencies.filter(({ childProps }) =>
          childProps.includes(id),
        ),
      )
    const sections =
      applicantDependencies.length && submittedSections
        ? submittedSections.map((section) => ({
            ...section,
            isHidden: section.isHidden || hiddenForLogin(section.id),
            screens: section.screens?.map((screen) => ({
              ...screen,
              isHidden: screen.isHidden || hiddenForLogin(screen.id),
              fields: screen.fields?.map((field) => ({
                ...field,
                isHidden: field.isHidden || hiddenForLogin(field.id),
              })),
            })),
          }))
        : submittedSections
    const currentSection = this.getCurrentSection(sections, currentSectionId)
    const currentScreen = this.getCurrentScreen(currentSection, currentScreenId)

    let completedArray = application.completed || []
    let draftFinishedSteps = application.draftFinishedSteps || 0

    // Going forward or backward in the application
    if (submitScreenDto.increment === true) {
      if (this.doesSectionHaveScreen(currentSection)) {
        if (!completedArray.includes(currentScreenId)) {
          completedArray = [...completedArray, currentScreenId]
        }
        if (this.isLastScreenInSection(currentSection, currentScreenId)) {
          if (!completedArray.includes(currentSectionId)) {
            completedArray = [...completedArray, currentSectionId]
            if (
              currentSection.sectionType !== SectionTypes.PAYMENT ||
              !form.hasSummaryScreen
            ) {
              draftFinishedSteps = draftFinishedSteps + 1
            }
          }
        }
      } else {
        if (!completedArray.includes(currentSectionId)) {
          completedArray = [...completedArray, currentSectionId]
          if (
            currentSection.sectionType !== SectionTypes.PREMISES &&
            (currentSection.sectionType !== SectionTypes.PAYMENT ||
              !form.hasSummaryScreen)
          ) {
            draftFinishedSteps = draftFinishedSteps + 1
          }
        }
      }
    } else if (submitScreenDto.increment === false) {
      if (
        this.doesSectionHaveScreen(currentSection) &&
        !this.isFirstScreenInSection(currentSection, currentScreenId)
      ) {
        const previousScreen = this.getPreviousScreen(
          currentSection,
          currentScreenId,
        )
        if (previousScreen && completedArray.includes(previousScreen.id)) {
          completedArray = completedArray.filter(
            (id) => id !== previousScreen.id,
          )
        }
      } else if (
        !this.doesSectionHaveScreen(currentSection) ||
        (this.doesSectionHaveScreen(currentSection) &&
          this.isFirstScreenInSection(currentSection, currentScreenId))
      ) {
        const previousSection = this.getPreviousSection(
          sections,
          currentSectionId,
        )
        if (previousSection) {
          if (completedArray.includes(previousSection.id)) {
            completedArray = completedArray.filter(
              (id) => id !== previousSection.id,
            )
            if (
              previousSection.sectionType !== SectionTypes.PAYMENT ||
              !form.hasSummaryScreen
            ) {
              draftFinishedSteps = Math.max(0, draftFinishedSteps - 1)
            }
          }
          if (this.doesSectionHaveScreen(previousSection)) {
            const lastScreenOfPreviousSection =
              this.getLastScreenInSection(previousSection)
            if (
              lastScreenOfPreviousSection &&
              completedArray.includes(lastScreenOfPreviousSection.id)
            ) {
              completedArray = completedArray.filter(
                (id) => id !== lastScreenOfPreviousSection.id,
              )
            }
          }
        }
      }
    }

    await this.sequelize.transaction(async (transaction) => {
      application.completed = completedArray
      application.draftFinishedSteps = draftFinishedSteps
      application.draftTotalSteps = await this.calculateDraftTotalSteps(
        sections,
        form.hasSummaryScreen,
      )
      await application.save({ transaction })

      await Promise.all(
        (sections ?? []).flatMap((section) =>
          (section.screens ?? []).flatMap((screen) =>
            (screen.fields ?? [])
              .filter(
                (field) =>
                  (section.isHidden || screen.isHidden || field.isHidden) &&
                  (field.fieldType === FieldTypesEnum.CHECKBOX ||
                    field.fieldType === FieldTypesEnum.DROPDOWN_LIST ||
                    field.fieldType === FieldTypesEnum.RADIO_BUTTONS),
              )
              .map((field) =>
                this.valueModel.update(
                  {
                    json: this.mergeFieldValue(
                      ValueTypeFactory.getKeys(
                        field.fieldType,
                        field.fieldSettings,
                      ) ?? [],
                      field.fieldType === FieldTypesEnum.CHECKBOX
                        ? { checkboxValue: false }
                        : { label: null, value: null },
                    ),
                  },
                  {
                    where: {
                      applicationId,
                      fieldId: field.id,
                      fieldType: field.fieldType,
                    },
                    transaction,
                  },
                ),
              ),
          ),
        ),
      )

      if (
        currentScreen &&
        !currentSection.isHidden &&
        !currentScreen.isHidden
      ) {
        const filteredFields = currentScreen.fields?.filter(
          (field) => field.isHidden === false,
        )

        const filteredScreenDto = { ...currentScreen, fields: filteredFields }
        const populatedFieldIds = new Set(
          application.values
            ?.filter(({ displayMetadata }) => displayMetadata != null)
            .map(({ fieldId }) => fieldId),
        )

        await Promise.all(
          (filteredScreenDto.fields ?? [])
            .filter((field) => field.fieldType !== FieldTypesEnum.FILE)
            .map(async (field) => {
              const keys = ValueTypeFactory.getKeys(
                field.fieldType,
                field.fieldSettings ?? {},
              )
              if (!keys) {
                throw new BadRequestException(
                  `Unsupported value field type '${field.fieldType}'`,
                )
              }
              if (
                (field.isPartOfMultiset && !populatedFieldIds.has(field.id)) ||
                (field.fieldType === FieldTypesEnum.FAMILY &&
                  field.fieldSettings?.familyType === FamilyTypes.CHILD) ||
                // One value per registration participant, replaced on save
                field.fieldType === FieldTypesEnum.REGISTRATION
              ) {
                await this.valueModel.destroy({
                  where: {
                    fieldId: field.id,
                    applicationId,
                  },
                  transaction,
                })

                await Promise.all(
                  (field.values ?? []).map((value, index) =>
                    this.valueModel.create(
                      {
                        fieldId: field.id,
                        fieldType: field.fieldType,
                        applicationId,
                        order: index,
                        json:
                          value.json == null
                            ? value.json
                            : pick(value.json, keys),
                      } as Value,
                      { transaction },
                    ),
                  ),
                )
              } else {
                await Promise.all(
                  (field.values ?? [])
                    .filter((value) => value?.json != null)
                    .map((value) =>
                      this.valueModel.update(
                        {
                          json: this.mergeFieldValue(keys, value.json),
                        },
                        {
                          where: {
                            id: value.id,
                            applicationId,
                            fieldId: field.id,
                            fieldType: field.fieldType,
                          },
                          transaction,
                        },
                      ),
                    ),
                )
              }
            }),
        )
      }
    })
  }

  private mergeFieldValue(
    keys: (keyof ValueType)[],
    value?: Partial<Record<keyof ValueType, unknown>>,
  ) {
    const allowed = this.sequelize.escape(JSON.stringify(keys))
    const patch = this.sequelize.escape(JSON.stringify(pick(value, keys)))
    // Keep the merge atomic and remove unrelated keys left by earlier saves.
    return this.sequelize.literal(
      `(SELECT COALESCE(jsonb_object_agg(key, value), '{}'::jsonb)
        FROM jsonb_each(CASE WHEN jsonb_typeof("json"::jsonb) = 'object'
          THEN "json"::jsonb ELSE '{}'::jsonb END)
        WHERE ${allowed}::jsonb ? key) || ${patch}::jsonb`,
    )
  }

  async deleteApplication(id: string, user: User): Promise<void> {
    const fileKeys = await this.sequelize.transaction(async (transaction) => {
      const application = await this.applicationModel.findByPk(id, {
        include: [{ model: Value, as: 'values', separate: true }],
        transaction,
        lock: Transaction.LOCK.UPDATE,
      })

      if (!application) {
        throw new NotFoundException(`Application with id '${id}' not found`)
      }

      const form = await this.formModel.findByPk(application.formId, {
        transaction,
      })

      if (!form) {
        throw new NotFoundException(
          `Form with id '${application.formId}' not found`,
        )
      }

      const loginTypes = await this.getLoginTypes(user)
      const hasRequiredDelegation = this.hasDelegation(user, form.delegations)
      if (
        !this.doesUserMatchApplication(application, user) ||
        !hasRequiredDelegation
      ) {
        throw new ForbiddenException(
          `User does not have permission to delete application '${id}'`,
        )
      }

      const keys = getApplicationFiles(application, this.logger).map(
        ({ key }) => key,
      )
      await this.applicationEventModel.destroy({
        where: { applicationId: id },
        transaction,
      })

      await this.valueModel.destroy({
        where: { applicationId: id },
        transaction,
      })

      await application.destroy({ transaction })
      return keys
    })

    await Promise.all(
      fileKeys.map((key) => this.fileService.deleteFileFromStorage(key)),
    )
  }

  async getDataFromUrl(
    dataFromUrlRequestDto: DataFromUrlReqDto,
    user: User,
  ): Promise<DataFromUrlResDto> {
    const fieldId = dataFromUrlRequestDto.fieldId?.trim()
    if (!fieldId) {
      throw new BadRequestException(`fieldId is required`)
    }
    const slug = dataFromUrlRequestDto.slug?.trim()
    if (!slug) {
      throw new BadRequestException(`slug is required`)
    }

    const field = await this.fieldModel.findByPk(fieldId)

    if (!field) {
      throw new NotFoundException(`Field with id '${fieldId}' not found`)
    }

    const fieldSettings = field.fieldSettings

    if (!fieldSettings) {
      throw new NotFoundException(
        `Field settings for field with id '${fieldId}' not found`,
      )
    }
    const fieldType = field.fieldType

    const form = await this.getForm(slug)

    if (form.isInaccessible) {
      throw new ForbiddenException(`Form with id '${form.id}' is inaccessible`)
    }

    // Ownership + access check: field must belong to the requested form,
    // and the current user's loginTypes must be allowed for that form.
    const allowedLoginTypes = await this.getAllowedLoginTypes(form)
    const loginTypes = await this.getLoginTypes(user)
    const hasRequiredDelegation = this.hasDelegation(user, form.delegations)
    if (
      !this.isLoginAllowed(loginTypes, allowedLoginTypes) ||
      !hasRequiredDelegation
    ) {
      throw new ForbiddenException(
        `User does not have permission to fetch external data for form '${slug}'`,
      )
    }

    const fieldBelongsToForm = (form.sections ?? []).some((section) =>
      (section.screens ?? []).some((screen) =>
        (screen.fields ?? []).some((f) => f.id === field.id),
      ),
    )
    if (!fieldBelongsToForm) {
      throw new ForbiddenException(
        `User does not have permission to fetch external data for field '${field.id}'`,
      )
    }

    let response = new DataFromUrlResDto()

    if (
      fieldType === FieldTypesEnum.DROPDOWN_LIST &&
      fieldSettings.listType &&
      (fieldSettings.listType === ListTypesEnum.ZENDESK_FIELD_OPTIONS ||
        fieldSettings.listType === ListTypesEnum.ZENDESK_CUSTOM_OBJECT)
    ) {
      const orgNationalId = dataFromUrlRequestDto.orgNationalId?.trim()
      if (!orgNationalId) {
        throw new BadRequestException(
          `orgNationalId is required for Zendesk list lookups`,
        )
      }
      if (orgNationalId !== form.organizationNationalId) {
        throw new ForbiddenException(
          `User does not have permission to fetch Zendesk data for organization '${orgNationalId}'`,
        )
      }

      const organizationInstance = await this.getOrganizationZendeskInfo(form)

      dataFromUrlRequestDto.zendeskInstance =
        organizationInstance.zendeskInstance
      dataFromUrlRequestDto.zendeskBrandId = organizationInstance.zendeskBrandId

      response = await this.serviceManager.getListFromZendesk(
        fieldSettings,
        dataFromUrlRequestDto,
      )
    } else {
      dataFromUrlRequestDto.actorNationalId =
        user.actor?.nationalId || user.nationalId

      dataFromUrlRequestDto.nationalId = user.nationalId

      dataFromUrlRequestDto.fieldType = fieldType
      dataFromUrlRequestDto.identifier = field.identifier
      dataFromUrlRequestDto.fieldId = undefined
      dataFromUrlRequestDto.orgNationalId = undefined

      response = await this.serviceManager.getDataFromUrl(
        fieldSettings,
        dataFromUrlRequestDto,
      )
    }

    return response
  }

  async notifyExternalService(
    notificationDto: NotificationDto,
    user: User,
  ): Promise<NotificationResponseDto> {
    const application = await this.applicationModel.findByPk(
      notificationDto.applicationId,
      notificationDto.command === NotificationCommands.POPULATE
        ? undefined
        : { include: [{ model: Value, as: 'values' }] },
    )

    if (!application) {
      throw new NotFoundException(
        `Application with id '${notificationDto.applicationId}' not found`,
      )
    }

    const form = await this.formModel.findByPk(application.formId)
    if (!form) {
      throw new NotFoundException(
        `Form with id '${application.formId}' not found for application '${notificationDto.applicationId}'`,
      )
    }

    if (form.isInaccessible || form.status === FormStatus.ARCHIVED) {
      throw new ForbiddenException(`Form with id '${form.id}' is inaccessible`)
    }

    const loginTypes = await this.getLoginTypes(user)
    const hasRequiredDelegation = this.hasDelegation(user, form.delegations)
    if (
      !this.doesUserMatchApplication(application, user) ||
      !hasRequiredDelegation
    ) {
      throw new ForbiddenException(
        `User does not have permission to notify for application '${notificationDto.applicationId}'`,
      )
    }

    const submissionUrl = form.submissionServiceUrl

    if (!submissionUrl) {
      throw new BadRequestException(
        `Form '${application.formId}' does not have a submissionServiceUrl configured`,
      )
    }

    if (notificationDto.command === NotificationCommands.POPULATE) {
      if (!this.isFakeUserAllowed(form, user)) {
        throw new ForbiddenException(
          'User is not allowed to populate this form',
        )
      }
      return this.populateField(
        application,
        form,
        notificationDto.fieldId,
        user,
        loginTypes,
        notificationDto.screenDto,
      )
    }

    const nationalId = user.nationalId
    const actorNationalId = user.actor?.nationalId || user.nationalId

    notificationDto.nationalId = nationalId
    notificationDto.actorNationalId = actorNationalId

    if (
      !notificationDto.screenDto &&
      notificationDto.command !== NotificationCommands.VALIDATE_ELIGIBILITY
    ) {
      throw new BadRequestException(
        `Screen was not provided in the notification DTO for application '${notificationDto.applicationId}'`,
      )
    }

    const screen = notificationDto.screenDto

    if (
      notificationDto.command !== NotificationCommands.SUBMIT &&
      notificationDto.screenDto
    ) {
      notificationDto.fields =
        this.applicationMapper.mapScreenToNotificationFields(
          notificationDto.screenDto,
          application.dependencies,
        )
      if (notificationDto.command === NotificationCommands.VALIDATE) {
        const definition = await this.getApplicationForm(
          form.id,
          application.id,
          form.slug,
        )
        const applicationDto = this.applicationMapper.mapFormToApplicationDto(
          definition,
          application,
          loginTypes,
        )
        const configuredScreen = applicationDto.sections
          ?.flatMap((section) => section.screens ?? [])
          .find((item) => item.id === notificationDto.screenDto?.id)
        if (!configuredScreen) {
          throw new BadRequestException('Screen is not available for VALIDATE')
        }
        notificationDto.fields.push(
          ...this.applicationMapper.mapConnectedFieldsToApplicationJsonFields(
            applicationDto,
            configuredScreen.id,
            configuredScreen.inputFieldIds ?? [],
          ),
        )
      }
      notificationDto.screenDto = undefined
    }

    const response = await this.notifyService.sendNotification(
      notificationDto,
      submissionUrl,
    )

    response.screen = screen

    if (response.screen) {
      response.screen.screenError = {
        hasError: false,
        title: { is: '', en: '' },
        message: { is: '', en: '' },
      }
    }

    if (!response.operationSuccessful) {
      if (
        notificationDto.command === NotificationCommands.VALIDATE ||
        notificationDto.command === NotificationCommands.VALIDATE_ELIGIBILITY
      ) {
        const screenError = this.getDefaultScreenErrorValidate()
        if (response.screen) {
          response.screen.screenError = screenError
        } else {
          response.screenError = screenError
        }
      }
    } else if (response.screenError?.hasError) {
      if (
        notificationDto.command === NotificationCommands.VALIDATE ||
        notificationDto.command === NotificationCommands.VALIDATE_ELIGIBILITY
      ) {
        const screenError =
          response.screenError.title?.is || response.screenError.message?.is
            ? response.screenError
            : this.getDefaultScreenErrorValidate()
        if (response.screen) {
          response.screen.screenError = screenError
        } else {
          response.screenError = screenError
        }
      }
    }

    if (!response.operationSuccessful || response.screenError?.hasError) {
      this.logger.error(
        `Failed to notify external service for application '${
          notificationDto.applicationId
        }'${
          screen ? ` on screen: '${screen.id}'` : ' for premises'
        } with command ${notificationDto.command}`,
      )
    }

    return response
  }

  private async populateField(
    application: Application,
    form: Form,
    fieldId: string | undefined,
    user: User,
    loginTypes: string[],
    currentScreen?: ScreenDto,
  ): Promise<NotificationResponseDto> {
    if (
      application.pruned ||
      application.status !== ApplicationStatus.DRAFT ||
      !form.submissionServiceUrl.trim() ||
      form.submissionServiceUrl === 'zendesk'
    ) {
      throw new ForbiddenException(
        'POPULATE is not available for this application',
      )
    }

    const definition = await this.getApplicationForm(
      form.id,
      application.id,
      form.slug,
    )
    if (
      !this.isLoginAllowed(
        loginTypes,
        await this.getAllowedLoginTypes(definition),
      )
    ) {
      throw new ForbiddenException('User is not allowed to populate this form')
    }

    const dto = this.applicationMapper.mapFormToApplicationDto(
      definition,
      application,
      loginTypes,
    )
    const screen = dto.sections
      ?.filter((section) => !section.isHidden)
      .flatMap((section) => section.screens ?? [])
      .find(
        (screen) =>
          !screen.isHidden &&
          screen.fields?.some((field) => field.id === fieldId),
      )
    const field = screen?.fields?.find((field) => field.id === fieldId)
    // Same-screen selections are not persisted until navigation. Only use
    // submitted answers, never client-provided visibility or field definitions.
    if (field?.isHidden && screen && currentScreen?.id === screen.id) {
      const parents = dto.dependencies?.filter((dependency) =>
        dependency.childProps?.includes(field.id),
      )
      if (parents?.length) {
        field.isHidden = !isDependencyTargetVisible(parents, (dependency) => {
          const { parentProp } = dependency
          if (isApplicantDependencyParent(parentProp)) {
            return dependency.isSelected === true
          }
          const controller = screen.fields?.find((candidate) =>
            isDependencyController(candidate, parentProp),
          )
          if (!controller) return dependency.isSelected !== false
          const answer = currentScreen.fields?.find(
            (candidate) => candidate.id === controller.id,
          )
          return (
            !controller.isHidden &&
            isDependencySelected(
              { ...controller, values: answer?.values },
              parentProp,
              screen.isMulti && controller.isPartOfMultiset !== false
                ? undefined
                : 0,
            )
          )
        })
      }
    }
    if (
      !screen ||
      !field ||
      field.isHidden ||
      !field.fieldSettings?.shouldPopulate ||
      !supportsPopulation(field) ||
      (screen.isMulti &&
        field.isPartOfMultiset &&
        !supportsMultisetPopulation(field))
    ) {
      throw new BadRequestException('Field is not available for POPULATE')
    }

    const hasSavedValues = (values: Value[]) =>
      values.some(({ json, displayMetadata }) =>
        field.fieldType === FieldTypesEnum.NATIONAL_ID
          ? hasNationalIdValue(json)
          : field.fieldType === FieldTypesEnum.ISK_NUMBERBOX
          ? hasCurrencyValue(json)
          : field.fieldType === FieldTypesEnum.EMAIL
          ? hasEmailValue(json)
          : field.fieldType === FieldTypesEnum.PHONE_NUMBER
          ? hasPhoneNumberValue(json)
          : field.fieldType === FieldTypesEnum.NUMBERBOX
          ? hasNumberValue(json)
          : isRealEstateField(field)
          ? hasRealEstateValue(json)
          : isVehicleField(field)
          ? hasVehicleValue(json)
          : Boolean(displayMetadata) ||
            Object.values(json ?? {}).some((value) =>
              Array.isArray(value)
                ? value.length > 0
                : value != null && value !== '' && value !== false,
            ),
      )
    const fetchPopulation = async () => {
      const notification: NotificationDto & { fieldIdentifier: string } = {
        command: NotificationCommands.POPULATE,
        applicationId: application.id,
        nationalId: user.nationalId,
        actorNationalId: user.actor?.nationalId ?? user.nationalId,
        organizationNationalId: form.organizationNationalId,
        slug: form.slug,
        isTest: application.isTest,
        fieldIdentifier: field.identifier,
        ...(field.fieldSettings?.inputFieldIds?.length
          ? {
              fields:
                this.applicationMapper.mapConnectedFieldsToApplicationJsonFields(
                  dto,
                  screen.id,
                  field.fieldSettings.inputFieldIds,
                ),
            }
          : {}),
      }
      let payload: unknown = getLocalPopulationMock(
        field.fieldType,
        application.isTest,
        field.fieldSettings?.assetType,
      )
      if (payload === undefined) {
        const response = await this.notifyService.sendNotification(
          notification,
          form.submissionServiceUrl,
        )
        if (!response.operationSuccessful || response.screenError?.hasError) {
          if (response.screenError?.hasError) {
            this.logger.error(
              `Failed to populate field '${field.id}' for application '${application.id}'`,
            )
            return {
              operationSuccessful: false,
              screenError: response.screenError,
            }
          }
          throw new BadGatewayException('POPULATE service request failed')
        }
        payload = response.population
      } else {
        this.notifyService.logRequest(
          notification,
          `local mock (${form.submissionServiceUrl})`,
        )
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
      return parsePopulation(
        payload,
        field.fieldType,
        field.fieldSettings?.assetType,
      )
    }

    if (usesTransientPopulationOptions(field)) {
      const population = await fetchPopulation()
      if (!('items' in population)) return population
      const answer = field.values?.[0]
      const existingValues =
        screen.isMulti && field.isPartOfMultiset
          ? field.values ?? []
          : answer
          ? [answer]
          : undefined
      const values =
        existingValues ??
        (await this.sequelize.transaction(async (transaction) => {
          const draft = await this.applicationModel.findByPk(application.id, {
            transaction,
            lock: transaction.LOCK.UPDATE,
          })
          if (
            !draft ||
            draft.pruned ||
            draft.status !== ApplicationStatus.DRAFT
          ) {
            throw new ConflictException('Application is no longer a draft')
          }
          const where = { applicationId: application.id, fieldId: field.id }
          const rows = await this.valueModel.findAll({ where, transaction })
          const existing = rows[0]
          const row =
            existing ??
            (await this.valueModel.create(
              {
                ...where,
                fieldType: field.fieldType,
                order: 0,
                json: {},
              } as Value,
              { transaction },
            ))
          return [{ id: row.id, order: row.order, json: row.json }]
        }))
      return {
        operationSuccessful: true,
        screen: { ...screen, fields: [{ ...field, values }] },
        populationOptions: population.items.map((option) => ({
          json: option.value,
          displayMetadata: option.displayMetadata,
          isSelected: option.isSelected,
        })),
      }
    }

    const values = await this.sequelize.transaction(async (transaction) => {
      // Deduplicate simultaneous requests for the same field, not the whole screen.
      await this.sequelize.query(
        'SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))',
        {
          replacements: { key: `${application.id}:${field.id}` },
          transaction,
        },
      )
      const where = { applicationId: application.id, fieldId: field.id }
      const loadValues = (lock = false) =>
        this.valueModel.findAll({
          where,
          order: [['order', 'ASC']],
          transaction,
          lock: lock ? transaction.LOCK.UPDATE : undefined,
        })
      let rows = await loadValues()
      if (hasSavedValues(rows)) return rows

      const population = await fetchPopulation()
      if (!('items' in population)) return population
      const entries: {
        json: ValueType
        displayMetadata: DisplayMetadataDto
      }[] = population.items.map(({ value, displayMetadata }) => ({
        json:
          field.fieldType === FieldTypesEnum.FILE
            ? { ...value, s3Key: [] }
            : value,
        displayMetadata,
      }))
      if (!entries.length && isVehicleField(field)) {
        entries.push({ json: {}, displayMetadata: {} })
      }

      const draft = await this.applicationModel.findByPk(application.id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      })
      if (!draft || draft.pruned || draft.status !== ApplicationStatus.DRAFT) {
        throw new ConflictException('Application is no longer a draft')
      }
      rows = await loadValues(true)
      if (
        hasSavedValues(rows) ||
        (!entries.length && field.fieldType !== FieldTypesEnum.NATIONAL_ID)
      ) {
        return rows
      }

      const populatedRows = await Promise.all(
        entries.map(async ({ json, displayMetadata }, order) => {
          const existing = rows[order]
          if (existing) {
            return existing.update(
              { json, displayMetadata, order },
              { transaction },
            )
          }
          return this.valueModel.create(
            {
              ...where,
              fieldType: field.fieldType,
              order,
              json,
              displayMetadata,
            } as Value,
            { transaction },
          )
        }),
      )
      if (
        field.fieldType === FieldTypesEnum.NATIONAL_ID ||
        isVehicleField(field)
      ) {
        await Promise.all(
          rows.slice(entries.length).map((row) => row.destroy({ transaction })),
        )
      }
      return populatedRows
    })
    if (!Array.isArray(values)) return values
    return {
      operationSuccessful: true,
      screen: {
        ...screen,
        fields: [
          {
            ...field,
            values: values.map(({ id, order, json, displayMetadata }) => ({
              id,
              order,
              json,
              displayMetadata,
            })),
          },
        ],
      },
    }
  }

  private getDefaultScreenErrorValidate(): ValidationErrorDto {
    return {
      hasError: true,
      title: {
        is: 'Ekki tókst að tengjast ytri þjónustu',
        en: 'Could not connect to external service',
      },
      message: {
        is: 'Vinsamlega reyndu aftur síðar eða sendu póst á island@island.is',
        en: 'Please try again later or send an email to island@island.is',
      },
    }
  }

  private async getOrganizationZendeskInfo(
    form: Form,
  ): Promise<{ zendeskInstance: string; zendeskBrandId: string }> {
    const organization = await this.organizationModel.findOne({
      where: { nationalId: form.organizationNationalId },
    })

    if (!organization) {
      throw new NotFoundException(
        `Organization with nationalId '${form.organizationNationalId}' not found`,
      )
    }

    const zendeskInstance = organization.zendeskInstance ?? ''
    const zendeskBrandId = form.zendeskBrandId ?? ''
    return { zendeskInstance, zendeskBrandId }
  }

  private doesSectionHaveScreen(sectionDto: SectionDto): boolean {
    return sectionDto.screens !== undefined && sectionDto.screens.length > 0
  }

  private isLastScreenInSection(
    sectionDto: SectionDto,
    screenId: string,
  ): boolean {
    const screens = sectionDto.screens ?? []
    const idx = screens.findIndex((s) => s.id === screenId)

    if (idx === -1) {
      throw new NotFoundException(
        `Screen with id '${screenId}' not found in section '${sectionDto.id}'`,
      )
    }

    for (let i = idx + 1; i < screens.length; i++) {
      if (screens[i]?.isHidden === false) {
        return false
      }
    }

    return true
  }

  private isFirstScreenInSection(
    sectionDto: SectionDto,
    screenId: string,
  ): boolean {
    const screens = sectionDto.screens ?? []
    const idx = screens.findIndex((s) => s.id === screenId)

    if (idx === -1) {
      throw new NotFoundException(
        `Screen with id '${screenId}' not found in section '${sectionDto.id}'`,
      )
    }

    for (let i = 0; i < idx; i++) {
      if (screens[i]?.isHidden === false) {
        return false
      }
    }

    return true
  }

  private getCurrentScreen(
    sectionDto: SectionDto,
    screenId: string,
  ): ScreenDto | null {
    if (screenId === '') {
      return null
    }
    const list = sectionDto.screens ?? []
    const screenDto = list.find((screen) => screen.id === screenId)

    if (!screenDto) {
      throw new NotFoundException(
        `Screen with id '${screenId}' not found in section '${sectionDto.id}'`,
      )
    }

    return screenDto
  }

  private getPreviousScreen(
    sectionDto: SectionDto,
    screenId: string,
  ): ScreenDto | null {
    const list = sectionDto.screens ?? []
    const idx = list.findIndex((s) => s.id === screenId)
    if (idx <= 0) {
      return null
    }
    for (let i = idx - 1; i >= 0; i--) {
      const screen = list[i]
      if (screen?.isHidden === false) {
        return screen
      }
    }
    return null
  }

  private getCurrentSection(
    sections: SectionDto[] | undefined,
    sectionId: string,
  ): SectionDto {
    const list = sections ?? []
    const sectionDto = list.find((section) => section.id === sectionId)

    if (!sectionDto) {
      throw new NotFoundException(
        `Section with id '${sectionId}' not found in application`,
      )
    }

    return sectionDto
  }

  private getPreviousSection(
    sections: SectionDto[] | undefined,
    sectionId: string,
  ): SectionDto | null {
    const list = sections ?? []
    const idx = list.findIndex((s) => s.id === sectionId)
    if (idx <= 0) {
      return null
    }
    for (let i = idx - 1; i >= 0; i--) {
      const section = list[i]
      if (section?.isHidden === false) {
        return section
      }
    }
    return null
  }

  private getLastScreenInSection(sectionDto: SectionDto): ScreenDto | null {
    const screens = sectionDto.screens ?? []
    for (let i = screens.length - 1; i >= 0; i--) {
      const screen = screens[i]
      if (screen?.isHidden === false) {
        return screen
      }
    }
    return null
  }

  private async calculateDraftTotalSteps(
    sections: SectionDto[] | undefined,
    hasSummaryScreen: boolean,
  ): Promise<number> {
    sections = sections?.filter(
      (section) =>
        section.isHidden === false &&
        section.sectionType !== SectionTypes.PREMISES &&
        section.sectionType !== SectionTypes.COMPLETED &&
        (section.sectionType !== SectionTypes.PAYMENT || !hasSummaryScreen),
    )
    const draftTotalSteps = sections?.length || 0

    return draftTotalSteps
  }

  private async getLoginTypes(user: User): Promise<string[]> {
    const loginTypes: string[] = []

    if (user.delegationType && user.delegationType.length > 0) {
      if (user.delegationType.includes(AuthDelegationType.ProcurationHolder)) {
        loginTypes.push(ApplicantTypesEnum.INDIVIDUAL_WITH_PROCURATION)
        loginTypes.push(ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER)
      } else if (
        user.delegationType.includes(AuthDelegationType.GeneralMandate) ||
        user.delegationType.includes(AuthDelegationType.Custom)
      ) {
        if (kennitala.isCompany(user.nationalId)) {
          loginTypes.push(
            ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_LEGAL_ENTITY,
          )
          loginTypes.push(ApplicantTypesEnum.LEGAL_ENTITY)
        } else {
          loginTypes.push(
            ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL,
          )
          loginTypes.push(ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION)
        }
      } else if (
        user.delegationType.includes(AuthDelegationType.LegalGuardian)
      ) {
        loginTypes.push(ApplicantTypesEnum.LEGAL_GUARDIAN)
        loginTypes.push(ApplicantTypesEnum.WARD_OF_LEGAL_GUARDIAN)
      }
    } else {
      loginTypes.push(ApplicantTypesEnum.INDIVIDUAL)
    }

    return loginTypes
  }

  async findAllApplicationsByAdminFilters(
    page: number,
    limit: number,
    institutionNationalId?: string,
    formId?: string,
    applicantNationalId?: string,
    searchStr?: string,
    from?: string,
    to?: string,
    locale?: Locale,
  ): Promise<ApplicationAdminResponseDto> {
    const fromDate = from
      ? new Date(new Date(from).setHours(0, 0, 0, 0))
      : undefined
    const toDate = to
      ? new Date(new Date(to).setHours(23, 59, 59, 999))
      : undefined

    const offset = (page - 1) * limit

    const { count, rows } = await this.applicationModel.findAndCountAll({
      distinct: true,
      col: 'id',
      where: {
        [Op.and]: [
          formId ? { formId } : {},
          applicantNationalId ? { nationalId: applicantNationalId } : {},
          fromDate ? { created: { [Op.gte]: fromDate } } : {},
          toDate ? { created: { [Op.lte]: toDate } } : {},
        ],
      },
      include: [
        {
          model: this.formModel,
          attributes: ['id', 'name', 'slug', 'status', 'organizationId'],
          required: true,
          where: { status: FormStatus.PUBLISHED },
          include: [
            {
              model: this.organizationModel,
              attributes: ['nationalId'],
              required: true,
              where: institutionNationalId
                ? { nationalId: institutionNationalId }
                : {},
            },
          ],
        },
        ...(searchStr
          ? [
              {
                model: Value,
                as: 'values',
                attributes: [],
                required: true,
                where: Sequelize.where(
                  Sequelize.cast(Sequelize.col('values.json'), 'text'),
                  { [Op.iLike]: `%${escapeLike(searchStr)}%` },
                ),
              },
            ]
          : []),
      ],
      limit,
      offset,
      order: [['modified', 'DESC']],
    })

    const mappedRows = rows.map((application) =>
      this.applicationMapper.mapApplicationToApplicationAdminDto(
        application,
        locale,
      ),
    )

    return {
      rows: mappedRows,
      count,
    }
  }

  async getAllApplicationTypes(
    institutionNationalId?: string,
    locale?: Locale,
  ): Promise<ApplicationTypeDto[]> {
    const forms = await this.formModel.findAll({
      attributes: ['id', 'name'],
      where: { status: FormStatus.PUBLISHED },
      include: [
        {
          model: Application,
          attributes: [],
          required: true, // ensures at least one application exists
          include: institutionNationalId
            ? [
                {
                  model: this.organizationModel,
                  attributes: [],
                  required: true,
                  where: { nationalId: institutionNationalId },
                },
              ]
            : [],
        },
      ],
      group: ['Form.id'],
    })

    return forms.map((form) => ({
      id: form.id,
      name: locale === 'is' ? form.name?.is : form.name?.en ?? '',
    }))
  }

  async getAllInstitutionsSuperAdmin(): Promise<InstitutionDto[]> {
    const organizations = await this.organizationModel.findAll({
      attributes: ['id', 'nationalId'],
      include: [
        {
          model: Form,
          attributes: [],
          required: true,
          where: { status: FormStatus.PUBLISHED },
          include: [
            {
              model: Application,
              attributes: [], // ensures at least one application exists
              required: true,
            },
          ],
        },
      ],
      group: ['Organization.id', 'Organization.national_id'],
    })

    return organizations.map((org) => ({
      nationalId: org.nationalId,
    }))
  }

  async getApplicationCountByTypeIdAndStatus(
    startDate: string,
    endDate: string,
    locale?: Locale,
    institutionNationalId?: string,
  ): Promise<ApplicationStatisticsDto[]> {
    if (!locale || !['is', 'en'].includes(locale)) {
      throw new Error(`Unsupported locale: ${locale}`)
    }
    const localeColumn = locale === 'is' ? `f.name ->> 'is'` : `f.name ->> 'en'`

    let institutionFilter = ''
    if (institutionNationalId) {
      institutionFilter = `
      AND o.national_id = :institutionNationalId
    `
    }

    const fromDate = new Date(new Date(startDate).setHours(0, 0, 0, 0))
    const toDate = new Date(new Date(endDate).setHours(23, 59, 59, 999))

    const query = `
    SELECT
      a.form_id AS "formId",
      ${localeColumn} AS "formName",
      o.national_id AS "institutionNationalId",
      COUNT(*)::integer AS "totalCount",
      COUNT(*) FILTER (WHERE a.status = '${ApplicationStatus.DRAFT}')::integer AS "inProgressCount",
      COUNT(*) FILTER (WHERE a.status = '${ApplicationStatus.COMPLETED}')::integer AS "completedCount"
    FROM public.application a
    JOIN public.form f ON f.id = a.form_id
    JOIN public.organization o ON o.id = f.organization_id
    WHERE a.created >= :startDate AND a.created <= :endDate
      AND f.status = '${FormStatus.PUBLISHED}'
    ${institutionFilter}
    GROUP BY a.form_id, ${localeColumn}, o.national_id;
  `

    const stats = await this.sequelize.query<ApplicationStatisticsDto>(query, {
      replacements: {
        startDate: fromDate,
        endDate: toDate,
        ...(institutionNationalId ? { institutionNationalId } : {}),
      },
      type: QueryTypes.SELECT,
    })

    return stats
  }
}
