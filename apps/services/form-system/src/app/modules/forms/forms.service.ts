import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import defaults from 'lodash/defaults'
import isEqual from 'lodash/isEqual'
import pick from 'lodash/pick'
import zipObject from 'lodash/zipObject'

import { SectionInfo } from '@/app/dataTypes/sectionInfo.model'
import { User } from '@island.is/auth-nest-tools'
import { AdminPortalScope } from '@island.is/auth/scopes'
import { AssetTypes, FamilyTypes } from '@island.is/form-system/enums'
import {
  ApplicationStatus,
  FieldTypesEnum,
  FormStatus,
  isApplicantDependencyParent,
  getApplicationValueDisplayMetadata,
  supportsMultisetPopulation,
  supportsPopulation,
  usesTransientPopulationOptions,
  SectionTypes,
  UpdateFormError,
  UpdateFormResponse,
  UpdateFormStatusDto,
  RegistrationParticipantStatus,
} from '@island.is/form-system/shared'
import { LOGGER_PROVIDER, Logger } from '@island.is/logging'
import { randomUUID } from 'crypto'
import { Op, Transaction, UniqueConstraintError } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { v4 as uuidV4 } from 'uuid'
import {
  ApplicantType,
  ApplicantTypes,
} from '../../dataTypes/applicantTypes/applicantType.model'
import {
  CertificationType,
  CertificationTypes,
} from '../../dataTypes/certificationTypes/certificationType.model'
import { Dependency } from '../../dataTypes/dependency.model'
import { FieldSettingsFactory } from '../../dataTypes/fieldSettings/fieldSettings.factory'
import {
  FieldType,
  FieldTypes,
} from '../../dataTypes/fieldTypes/fieldType.model'
import { ListType, ListTypes } from '../../dataTypes/listTypes/listType.model'
import { Option } from '../../dataTypes/option.model'
import { ValueTypeFactory } from '../../dataTypes/valueTypes/valueType.factory'
import { ValueType } from '../../dataTypes/valueTypes/valueType.model'
import { Application } from '../applications/models/application.model'
import { ApplicationEvent } from '../applications/models/applicationEvent.model'
import { Value } from '../applications/models/value.model'
import { FieldDto } from '../fields/models/dto/field.dto'
import { Field } from '../fields/models/field.model'
import { FileService } from '../file/file.service'
import { FormCertificationTypeDto } from '../formCertificationTypes/models/dto/formCertificationType.dto'
import { FormCertificationType } from '../formCertificationTypes/models/formCertificationType.model'
import { ListItem } from '../listItems/models/listItem.model'
import { RegistrationSlot } from '../registrationSlots/models/registrationSlot.model'
import { OrganizationPermission } from '../organizationPermissions/models/organizationPermission.model'
import { Organization } from '../organizations/models/organization.model'
import { ScreenDto } from '../screens/models/dto/screen.dto'
import { Screen } from '../screens/models/screen.model'
import { SectionDto } from '../sections/models/dto/section.dto'
import { Section } from '../sections/models/section.model'
import { FormDto, FormListItemDto } from './models/dto/form.dto'
import { FormResponseDto } from './models/dto/form.response.dto'
import { FormStatusTotalsDto } from './models/dto/form.status.totals.dto'
import { UpdateFormDto } from './models/dto/updateForm.dto'
import { CopyFormDto } from './models/dto/copyForm.dto'
import { Form } from './models/form.model'
import { OrganizationZendeskInstanceDto } from '../organizations/models/dto/organizationZendeskInstance.dto'
import {
  ApplicationJsonDto,
  ApplicationJsonFieldDto,
  ApplicationJsonFieldSettingsDto,
} from '../applications/models/dto/application.json.dto'
import { FormDelegationDto } from './models/dto/formDelegation.dto'
import { normalizeZendeskInstance } from '../../../utils/zendeskPartiesCustomFieldIds'
import { ImportFormDto } from './models/dto/importForm.dto'
import { formExportSchema } from './formExport.schema'
import { getApplicationFiles } from '../../../utils/applicationFiles'
import { getPopulationMock, parsePopulation } from '../applications/population'

const MAX_COPY_SLUG_RETRIES = 5

const registrationSampleValues = () =>
  [
    {
      name: 'Jón Jónsson',
      nationalId: '0101300180',
      status: RegistrationParticipantStatus.RESERVED,
      email: 'jon@example.com',
      phoneNumber: '+3545812345',
    },
    {
      name: 'Anna Jónsdóttir',
      nationalId: '0101300188',
      status: RegistrationParticipantStatus.WAITING_LIST,
      email: 'anna@example.com',
      phoneNumber: '+3545812346',
    },
  ].map((json, order) => ({ order, json }))
@Injectable()
export class FormsService {
  constructor(
    @InjectModel(Form)
    private readonly formModel: typeof Form,
    @InjectModel(Application)
    private readonly applicationModel: typeof Application,
    @InjectModel(Section)
    private readonly sectionModel: typeof Section,
    @InjectModel(Screen)
    private readonly screenModel: typeof Screen,
    @InjectModel(Field)
    private readonly fieldModel: typeof Field,
    @InjectModel(ListItem)
    private readonly listItemModel: typeof ListItem,
    @InjectModel(RegistrationSlot)
    private readonly registrationSlotModel: typeof RegistrationSlot,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(FormCertificationType)
    private readonly formCertificationTypeModel: typeof FormCertificationType,
    private readonly sequelize: Sequelize,
    @Inject(LOGGER_PROVIDER)
    private readonly logger: Logger,
    private readonly fileService: FileService,
    @InjectModel(ApplicationEvent)
    private readonly applicationEventModel: typeof ApplicationEvent,
  ) {}

  async getStatusTotals(user: User): Promise<FormStatusTotalsDto> {
    if (!user.scope.includes(AdminPortalScope.formSystemAdmin)) {
      throw new ForbiddenException('Only admins can get global form totals')
    }

    const counts = await this.formModel.count({
      group: ['status'],
      where: {
        status: [
          FormStatus.PUBLISHED,
          FormStatus.IN_DEVELOPMENT,
          FormStatus.PUBLISHED_BEING_CHANGED,
        ],
      },
    })
    const countFor = (status: Form['status']) =>
      counts.find((row) => row.status === status)?.count ?? 0

    return {
      published: countFor(FormStatus.PUBLISHED),
      inDevelopment: countFor(FormStatus.IN_DEVELOPMENT),
      publishedBeingChanged: countFor(FormStatus.PUBLISHED_BEING_CHANGED),
    }
  }

  async findAll(user: User, nationalId: string): Promise<FormResponseDto> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    if (user.nationalId !== nationalId && !isAdmin) {
      throw new ForbiddenException(
        `User does not have permission to get forms for organization with nationalId '${nationalId}'`,
      )
    }

    // the loader is not sending the nationalId
    if (nationalId === '0') {
      nationalId = user.nationalId
    }

    let organization = await this.organizationModel.findOne({
      where: { nationalId: nationalId },
    })

    if (!organization) {
      organization = await this.organizationModel.create({
        nationalId: nationalId,
      } as Organization)
    }

    const attributes: Array<keyof FormListItemDto> = [
      'id',
      'name',
      'slug',
      'modified',
      'status',
      'submissionServiceUrl',
      'isInaccessible',
      'lastModifiedBy',
      'derivedFrom',
    ]
    const forms = await this.formModel.findAll({
      attributes,
      where: {
        organizationId: organization.id,
        status: { [Op.ne]: FormStatus.ARCHIVED },
      },
      order: [['modified', 'DESC']],
    })

    const formResponseDto: FormResponseDto = {
      forms: forms.map((form) => pick(form, attributes)),
      organizationNationalIds: await this.organizationModel
        .findAll({
          attributes: ['nationalId'],
        })
        .then((organizations) => organizations.map((org) => org.nationalId)),
      organizations: await this.organizationModel
        .findAll({
          attributes: ['nationalId'],
        })
        .then((organizations) =>
          organizations.map(
            (org) =>
              ({
                value: org.nationalId,
                label: '',
                isSelected: org.nationalId === nationalId,
              } as Option),
          ),
        ),
    }

    return formResponseDto
  }

  async findOne(user: User, id: string): Promise<FormResponseDto> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const form = await this.findById(id)

    if (!form) {
      throw new NotFoundException(`Form with id '${id}' not found`)
    }

    const formOwnerNationalId = form.organizationNationalId

    if (user.nationalId !== formOwnerNationalId && !isAdmin) {
      throw new ForbiddenException(
        `User does not have permission to get form for organization with nationalId '${formOwnerNationalId}'`,
      )
    }

    const cleanedForm = await this.cleanDependencies(form)
    const formResponse = await this.buildFormResponse(cleanedForm)

    if (!formResponse) {
      throw new Error('Error generating form response')
    }

    return formResponse
  }

  async getJsonSample(user: User, id: string): Promise<FormResponseDto> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const form = await this.findById(id)

    if (!form) {
      throw new NotFoundException(`Form with id '${id}' not found`)
    }

    const formOwnerNationalId = form.organizationNationalId

    if (user.nationalId !== formOwnerNationalId && !isAdmin) {
      throw new ForbiddenException(
        `User does not have permission to get JSON sample for form with id '${id}'`,
      )
    }

    const formResponse = new FormResponseDto()
    formResponse.jsonSample = this.mapFormToJsonSample(form)

    if (!formResponse) {
      throw new Error('Error generating form response')
    }

    return formResponse
  }

  async create(
    user: User,
    organizationNationalId: string,
  ): Promise<FormResponseDto> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    if (user.nationalId !== organizationNationalId && !isAdmin) {
      throw new ForbiddenException(
        `User does not have permission to create form for organization with nationalId '${organizationNationalId}'`,
      )
    }

    const organization = await this.organizationModel.findOne({
      where: { nationalId: organizationNationalId },
    })

    if (!organization) {
      throw new NotFoundException(
        `Organization with nationalId ${organizationNationalId} not found`,
      )
    }

    const sectionInfo: SectionInfo = {
      title: { is: 'Staðfesting á umsókn', en: 'Application confirmation' },
      confirmationHeader: {
        is: 'Umsókn móttekin',
        en: 'Application received',
      },
      confirmationText: {
        is: 'Umsókn þín hefur verið móttekin og verður skoðuð.',
        en: 'Your application has been received and will be reviewed.',
      },
      additionalInfo: [
        {
          is: 'Við munum fara yfir umsókn þína.',
          en: 'We will review your application.',
        },
        {
          is: 'Við verðum í sambandi ef okkur vantar frekari upplýsingar.',
          en: 'We will get in touch if we need further information.',
        },
      ],
      additionalPremises: [],
    }

    const newForm = await this.formModel.create({
      organizationId: organization.id,
      organizationNationalId: organizationNationalId,
      status: FormStatus.IN_DEVELOPMENT,
      draftTotalSteps: 3,
      sectionInfo,
    } as Form)

    await this.createFormTemplate(newForm)

    // We are fetching the form again to get the full object with all relations
    const form = await this.findById(newForm.id)

    if (!form) {
      throw new NotFoundException(`Form with id '${newForm.id}' not found`)
    }

    const formResponse = await this.buildFormResponse(form)

    if (!formResponse) {
      throw new Error('Error generating form response')
    }

    return formResponse
  }

  async update(
    user: User,
    id: string,
    updateFormDto: UpdateFormDto,
  ): Promise<UpdateFormResponse> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const form = await this.formModel.findByPk(id)

    if (!form) {
      throw new NotFoundException(`Form with id '${id}' not found`)
    }

    const formOwnerNationalId = form.organizationNationalId

    if (user.nationalId !== formOwnerNationalId && !isAdmin) {
      throw new ForbiddenException(
        `User does not have permission to update form with id '${id}'`,
      )
    }

    const switchingToZendesk =
      form.submissionServiceUrl !== 'zendesk' &&
      updateFormDto.submissionServiceUrl === 'zendesk'
    const switchingToExternal =
      (!form.submissionServiceUrl?.trim() ||
        form.submissionServiceUrl === 'zendesk') &&
      updateFormDto.submissionServiceUrl?.trim() &&
      updateFormDto.submissionServiceUrl !== 'zendesk'

    Object.assign(form, updateFormDto)

    if (form.submissionServiceUrl === 'zendesk') {
      form.validateEligibility = false
    }

    const response = new UpdateFormResponse()

    try {
      await this.sequelize.transaction(async (transaction) => {
        if (updateFormDto.dependencies !== undefined) {
          const definition = await this.findById(id, transaction)
          const dependencyIds = this.getDependencyIds(definition)
          const applicantParents =
            this.getApplicantDependencyParents(definition)
          if (
            !(updateFormDto.dependencies ?? []).every(
              ({ parentProp, childProps }) =>
                (dependencyIds.has(parentProp) ||
                  applicantParents.has(parentProp)) &&
                childProps.every((prop) => dependencyIds.has(prop)),
            )
          ) {
            throw new BadRequestException(
              'Dependencies reference elements that do not belong to this form',
            )
          }
        }
        form.draftTotalSteps = await this.countDraftTotalSteps(
          form,
          transaction,
        )
        await form.save({ transaction })

        if (switchingToZendesk || switchingToExternal) {
          const sections = await this.sectionModel.findAll({
            attributes: ['id'],
            where: { formId: id },
            transaction,
          })

          const where = {
            sectionId: { [Op.in]: sections.map((section) => section.id) },
          }
          if (switchingToZendesk) {
            await this.screenModel.update(
              { shouldValidate: false, inputFieldIds: [] },
              { where, transaction },
            )
          }
          const screens = await this.screenModel.findAll({
            attributes: ['id'],
            where,
            transaction,
          })
          await this.fieldModel.update(
            {
              fieldSettings: this.sequelize.literal(
                switchingToZendesk
                  ? `"field_settings"::jsonb - 'shouldPopulate' - 'inputFieldIds' - 'isReadonly'`
                  : `"field_settings"::jsonb - 'zendeskIsCustomField' - 'zendeskCustomFieldId'`,
              ),
            },
            {
              where: {
                screenId: { [Op.in]: screens.map((screen) => screen.id) },
              },
              transaction,
            },
          )
        }
      })
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        const slug = updateFormDto.slug
        response.updateSuccess = false
        response.errors = [this.getSlugError(slug)]
      } else {
        throw error
      }
    }

    return response
  }

  private async countDraftTotalSteps(
    form: Form,
    transaction: Transaction,
  ): Promise<number> {
    const inputSections = await this.sectionModel.count({
      where: { formId: form.id, sectionType: SectionTypes.INPUT },
      transaction,
    })

    return (
      inputSections +
      1 +
      Number(form.hasSummaryScreen) +
      Number(form.hasPayment && !form.hasSummaryScreen)
    )
  }

  private getSlugError(slug?: string): UpdateFormError {
    return {
      field: 'slug',
      message: `slug '${slug}' er þegar í notkun. Vinsamlegast veldu annað slug.`,
    } as UpdateFormError
  }

  private isSlugUniqueConstraintError(
    error: unknown,
  ): error is UniqueConstraintError {
    return (
      error instanceof UniqueConstraintError &&
      Object.keys(error.fields ?? {}).includes('slug')
    )
  }

  private throwSlugConflict(slug?: string): never {
    throw new BadRequestException({
      updateSuccess: false,
      errors: [this.getSlugError(slug)],
    } as UpdateFormResponse)
  }

  async addDelegation(
    user: User,
    formDelegationDto: FormDelegationDto,
  ): Promise<void> {
    const { formId, delegation } = formDelegationDto

    await this.sequelize.transaction(async (transaction) => {
      const form = await this.formModel.findByPk(formId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      })

      if (!form) {
        throw new NotFoundException(`Form with id '${formId}' not found`)
      }

      const formOwnerNationalId = form.organizationNationalId

      if (
        user.nationalId !== formOwnerNationalId &&
        !user.scope.includes(AdminPortalScope.formSystemAdmin)
      ) {
        throw new ForbiddenException(
          `User does not have permission to add delegation to form with id '${formId}'`,
        )
      }

      if (!form.delegations.includes(delegation)) {
        form.delegations = [...form.delegations, delegation]
        await form.save({ transaction })
      }
    })
  }

  async deleteDelegation(
    user: User,
    formDelegationDto: FormDelegationDto,
  ): Promise<void> {
    const { formId, delegation } = formDelegationDto

    await this.sequelize.transaction(async (transaction) => {
      const form = await this.formModel.findByPk(formId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      })

      if (!form) {
        throw new NotFoundException(`Form with id '${formId}' not found`)
      }

      const formOwnerNationalId = form.organizationNationalId

      if (
        user.nationalId !== formOwnerNationalId &&
        !user.scope.includes(AdminPortalScope.formSystemAdmin)
      ) {
        throw new ForbiddenException(
          `User does not have permission to delete delegation from form with id '${formId}'`,
        )
      }

      if (form.delegations.includes(delegation)) {
        form.delegations = form.delegations.filter(
          (currentDelegation) => currentDelegation !== delegation,
        )
        await form.save({ transaction })
      }
    })
  }

  async exportForm(user: User, id: string): Promise<string> {
    const form = await this.findById(id)
    if (
      user.nationalId !== form.organizationNationalId &&
      !user.scope.includes(AdminPortalScope.formSystemAdmin)
    ) {
      throw new ForbiddenException(
        'User does not have permission to export form',
      )
    }

    return JSON.stringify({
      format: 'island.is/form-system',
      version: 2,
      form: form.toJSON(),
    })
  }

  async importForm(user: User, input: ImportFormDto): Promise<FormResponseDto> {
    if (
      user.nationalId !== input.organizationNationalId &&
      !user.scope.includes(AdminPortalScope.formSystemAdmin)
    ) {
      throw new ForbiddenException(
        'User does not have permission to import to this organization',
      )
    }

    let parsed: ReturnType<typeof formExportSchema.parse>
    try {
      parsed = formExportSchema.parse(JSON.parse(input.formJson))
    } catch {
      throw new BadRequestException(
        'Invalid or unsupported form export. Generate a new export file and try again.',
      )
    }

    const organization = await this.organizationModel.findOne({
      where: { nationalId: input.organizationNationalId },
    })
    if (!organization) {
      throw new NotFoundException('Destination organization not found')
    }

    const source = this.formModel.build(
      {
        ...parsed.form,
        organizationId: organization.id,
        organizationNationalId: organization.nationalId,
        organizationDisplayName:
          parsed.form.organizationNationalId !== organization.nationalId
            ? { is: '', en: '' }
            : parsed.form.organizationDisplayName,
        delegations:
          parsed.form.organizationNationalId !== organization.nationalId
            ? []
            : parsed.form.delegations,
        status: FormStatus.IN_DEVELOPMENT,
        isInaccessible: false,
        invalidationDate: null,
        lastModifiedBy: undefined,
      } as unknown as Form,
      {
        include: [
          {
            model: Section,
            include: [
              {
                model: Screen,
                include: [
                  { model: Field, include: [ListItem, RegistrationSlot] },
                ],
              },
            ],
          },
          FormCertificationType,
        ],
      },
    )

    const ids = new Set<string>()
    const registerId = (id: string) => {
      if (ids.has(id))
        throw new BadRequestException('Duplicate IDs in form export')
      ids.add(id)
    }
    registerId(source.id)
    for (const section of source.sections) {
      registerId(section.id)
      for (const screen of section.screens) {
        registerId(screen.id)
        for (const field of screen.fields) {
          registerId(field.id)
          for (const item of field.list ?? []) registerId(item.id)
        }
      }
    }
    const applicantParents = this.getApplicantDependencyParents(source)
    for (const { parentProp, childProps } of source.dependencies ?? []) {
      if (
        (!ids.has(parentProp) && !applicantParents.has(parentProp)) ||
        !childProps.every((id) => ids.has(id))
      ) {
        throw new BadRequestException(
          'Form export contains an invalid dependency',
        )
      }
    }

    const certifications = new Set(
      (await this.getCertificationTypes(organization.id)).map(
        (type) => type.id,
      ),
    )
    if (
      source.formCertificationTypes?.some(
        (type) => !certifications.has(type.certificationTypeId),
      )
    ) {
      throw new BadRequestException(
        'Certification type is not available in the destination organization',
      )
    }

    for (let retry = 0; retry < MAX_COPY_SLUG_RETRIES; retry++) {
      const slug = await this.getUniqueCopySlug(source.slug?.trim() || 'form')
      try {
        const imported = await this.copyForm(
          source.id,
          false,
          false,
          slug,
          undefined,
          undefined,
          source,
        )
        return this.buildFormResponse(await this.findById(imported.id))
      } catch (error) {
        if (!this.isSlugUniqueConstraintError(error)) throw error
        if (retry === MAX_COPY_SLUG_RETRIES - 1) this.throwSlugConflict(slug)
      }
    }
    throw new ConflictException('Unable to allocate a unique form slug')
  }

  async copy(
    user: User,
    id: string,
    copyFormDto: CopyFormDto,
  ): Promise<FormResponseDto> {
    const { organizationNationalId } = copyFormDto
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const form = await this.findById(id)

    if (!form) {
      throw new NotFoundException(`Form with id '${id}' not found`)
    }

    const formOwnerNationalId = form.organizationNationalId

    if (user.nationalId !== formOwnerNationalId && !isAdmin) {
      throw new ForbiddenException(
        `User does not have permission to copy form with id '${id}'`,
      )
    }

    if (!isAdmin && organizationNationalId !== formOwnerNationalId) {
      throw new ForbiddenException(
        `User does not have permission to copy form to organization with nationalId '${organizationNationalId}'`,
      )
    }

    let destinationOrganization: Organization | undefined

    if (isAdmin && organizationNationalId !== formOwnerNationalId) {
      const organization = await this.organizationModel.findOne({
        where: { nationalId: organizationNationalId },
      })
      if (!organization) {
        throw new NotFoundException(
          `Organization with nationalId ${organizationNationalId} not found`,
        )
      }

      destinationOrganization = organization
    }

    const copyToDifferentOrganization = destinationOrganization !== undefined
    const newSlugBase = copyToDifferentOrganization
      ? `${organizationNationalId}-${form.slug}`
      : `${form.slug}-afrit`

    let copyForm: Form | undefined
    let newSlug: string | undefined

    for (let retry = 0; retry < MAX_COPY_SLUG_RETRIES; retry++) {
      newSlug = await this.getUniqueCopySlug(newSlugBase)

      try {
        copyForm = await this.copyForm(
          id,
          false,
          form.isInaccessible,
          newSlug,
          destinationOrganization,
        )
        break
      } catch (error) {
        if (!this.isSlugUniqueConstraintError(error)) {
          throw error
        }

        if (retry === MAX_COPY_SLUG_RETRIES - 1) {
          this.throwSlugConflict(newSlug)
        }
      }
    }

    if (!copyForm) {
      this.throwSlugConflict(newSlug)
    }

    const formResponse = await this.buildFormResponse(
      await this.findById(copyForm.id),
    )

    if (!formResponse) {
      throw new Error('Error generating form response')
    }

    return formResponse
  }

  async updateStatus(
    user: User,
    id: string,
    updateFormStatusDto: UpdateFormStatusDto,
  ): Promise<FormResponseDto> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const form = await this.formModel.findByPk(id)

    if (!form) {
      throw new NotFoundException(`Form with id '${id}' not found`)
    }

    const formOwnerNationalId = form.organizationNationalId

    if (user.nationalId !== formOwnerNationalId && !isAdmin) {
      throw new ForbiddenException(
        `User does not have permission to update status of form with id '${id}'`,
      )
    }

    const { newStatus } = updateFormStatusDto
    const currentStatus = form.status

    if (
      newStatus === currentStatus &&
      (currentStatus === FormStatus.IN_DEVELOPMENT ||
        currentStatus === FormStatus.PUBLISHED_BEING_CHANGED)
    ) {
      const response = await this.deleteApplications(id)
      form.changed('modified', true)
      await form.save({ fields: ['modified'] })
      return response
    }

    if (newStatus === FormStatus.PUBLISHED) {
      await this.validateZendeskSettingsForPublish(form)
    }

    switch (currentStatus) {
      case FormStatus.IN_DEVELOPMENT:
        if (newStatus === FormStatus.PUBLISHED) {
          return await this.publishFormInDevelopment(id, form)
        } else if (newStatus === FormStatus.ARCHIVED) {
          return await this.deleteForm(id, form)
        }
        break
      case FormStatus.PUBLISHED:
        if (newStatus === FormStatus.ARCHIVED) {
          return await this.archiveForm(id, form)
        } else if (newStatus === FormStatus.PUBLISHED_BEING_CHANGED) {
          return await this.changePublishedForm(id, form)
        }
        break
      case FormStatus.PUBLISHED_BEING_CHANGED:
        if (newStatus === FormStatus.PUBLISHED) {
          return await this.publishFormBeingChanged(id, form)
        } else if (newStatus === FormStatus.ARCHIVED) {
          return await this.deleteForm(id, form)
        }
        break
    }
    throw new BadRequestException(
      `Invalid status transition from '${currentStatus}' to '${newStatus}'`,
    )
  }

  private async validateZendeskSettingsForPublish(form: Form): Promise<void> {
    if (form.submissionServiceUrl !== 'zendesk') {
      return
    }

    const organization = await this.organizationModel.findByPk(
      form.organizationId,
    )
    const zendeskBrandId = form.zendeskBrandId?.trim()
    const zendeskInstance = organization?.zendeskInstance?.trim()
    const supportedZendeskInstance = normalizeZendeskInstance(zendeskInstance)

    if (!zendeskBrandId || !zendeskInstance) {
      throw new BadRequestException(
        'Zendesk instance and brand ID must be configured before publishing a Zendesk form.',
      )
    }

    if (!supportedZendeskInstance) {
      throw new BadRequestException('Unsupported Zendesk tenant')
    }
  }

  private async getUniqueCopySlug(baseSlug: string): Promise<string> {
    let slug = baseSlug
    let suffix = 2

    while (await this.formModel.unscoped().count({ where: { slug } })) {
      slug = `${baseSlug}-${suffix}`
      suffix++
    }

    return slug
  }

  private async publishFormInDevelopment(
    id: string,
    form: Form,
  ): Promise<FormResponseDto> {
    const fileKeys: string[] = []
    await this.sequelize.transaction(async (transaction) => {
      try {
        const applications = await this.applicationModel.findAll({
          where: { formId: id },
          include: [
            {
              model: Value,
              as: 'values',
              where: { fieldType: FieldTypesEnum.FILE },
              required: false,
            },
          ],
          transaction,
        })

        for (const application of applications) {
          fileKeys.push(
            ...(await this.collectApplicationFiles(application, transaction)),
          )
          await this.applicationEventModel.destroy({
            where: { applicationId: application.id },
            transaction,
          })
          await application.destroy({ transaction })
        }

        form.status = FormStatus.PUBLISHED
        form.beenPublished = true
        form.isInaccessible = false
        await form.save({ transaction })
      } catch (error) {
        throw new InternalServerErrorException(
          `Unexpected error publishing form '${id}'.`,
        )
      }
    })

    await Promise.all(
      fileKeys.map((key) => this.fileService.deleteFileFromStorage(key)),
    )

    return new FormResponseDto()
  }

  async archiveForm(id: string, form: Form): Promise<FormResponseDto> {
    let copyForm: Form | undefined
    const fileKeys: string[] = []

    await this.sequelize.transaction(async (transaction) => {
      await form.reload({ transaction, lock: Transaction.LOCK.UPDATE })
      if (form.status !== FormStatus.PUBLISHED) {
        throw new ConflictException(`Form with id '${id}' is not published`)
      }

      const revisions = await this.formModel.findAll({
        where: {
          derivedFrom: id,
          status: FormStatus.PUBLISHED_BEING_CHANGED,
        },
        transaction,
      })
      for (const revision of revisions) {
        const applications = await this.applicationModel.findAll({
          where: { formId: revision.id },
          include: [
            {
              model: Value,
              as: 'values',
              separate: true,
              where: { fieldType: FieldTypesEnum.FILE },
              required: false,
            },
          ],
          transaction,
          lock: Transaction.LOCK.UPDATE,
        })
        for (const application of applications) {
          await this.applicationEventModel.destroy({
            where: { applicationId: application.id },
            transaction,
          })
          fileKeys.push(
            ...(await this.collectApplicationFiles(application, transaction)),
          )
          await application.destroy({ transaction })
        }
        await revision.destroy({ transaction })
      }

      const slug = form.slug
      fileKeys.push(...(await this.deleteDraftApplications(id, transaction)))

      form.status = FormStatus.ARCHIVED
      form.slug = `${form.slug}-archived-${Date.now()}`
      await form.save({ transaction })

      copyForm = await this.copyForm(
        id,
        false,
        true,
        slug,
        undefined,
        transaction,
      )
    })

    await Promise.all(
      fileKeys.map((key) => this.fileService.deleteFileFromStorage(key)),
    )

    if (!copyForm) {
      throw new Error('Error copying form')
    }

    const formResponse = await this.buildFormResponse(
      await this.findById(copyForm.id),
    )

    if (!formResponse) {
      throw new Error('Error generating form response')
    }

    return formResponse
  }

  private async publishFormBeingChanged(
    id: string,
    formToBePublished: Form,
  ): Promise<FormResponseDto> {
    const derivedFromId = formToBePublished.derivedFrom
    if (!derivedFromId) {
      throw new BadRequestException(
        `derivedFromId not found on form with id '${id}'`,
      )
    }

    const formToBeArchived = await this.formModel.findByPk(derivedFromId)
    if (!formToBeArchived) {
      throw new NotFoundException(`Form with id '${derivedFromId}' not found`)
    }

    const fileKeys: string[] = []
    await this.sequelize.transaction(async (transaction) => {
      try {
        await formToBeArchived.reload({
          transaction,
          lock: Transaction.LOCK.UPDATE,
        })
        if (formToBeArchived.status !== FormStatus.PUBLISHED) {
          throw new ConflictException(
            `Form with id '${derivedFromId}' is not published`,
          )
        }
        await formToBePublished.reload({
          transaction,
          lock: Transaction.LOCK.UPDATE,
        })

        const applications = await this.applicationModel.findAll({
          where: { formId: id },
          include: [
            {
              model: Value,
              as: 'values',
              where: { fieldType: FieldTypesEnum.FILE },
              required: false,
            },
          ],
          transaction,
        })

        for (const application of applications) {
          fileKeys.push(
            ...(await this.collectApplicationFiles(application, transaction)),
          )
          await application.destroy({ transaction })
        }

        fileKeys.push(
          ...(await this.deleteDraftApplications(derivedFromId, transaction)),
        )

        const slugToBeArchived = formToBeArchived.slug
        formToBeArchived.status = FormStatus.ARCHIVED
        formToBeArchived.slug = `${
          formToBeArchived.slug
        }-archived-${Date.now()}`
        await formToBeArchived.save({ transaction })

        formToBePublished.slug =
          formToBePublished.slug === `${slugToBeArchived}-i-breytingu`
            ? slugToBeArchived
            : formToBePublished.slug
        formToBePublished.status = FormStatus.PUBLISHED
        formToBePublished.isInaccessible = false
        await formToBePublished.save({ transaction })
      } catch (error) {
        throw new InternalServerErrorException(
          `Unexpected error publishing form '${id}'.`,
        )
      }
    })

    await Promise.all(
      fileKeys.map((key) => this.fileService.deleteFileFromStorage(key)),
    )

    const formResponse = await this.buildFormResponse(formToBeArchived)

    if (!formResponse) {
      throw new Error('Error generating form response')
    }

    return formResponse
  }

  private async changePublishedForm(
    id: string,
    form: Form,
  ): Promise<FormResponseDto> {
    const copyForm = await this.sequelize.transaction(async (transaction) => {
      await form.reload({ transaction, lock: Transaction.LOCK.UPDATE })
      if (form.status !== FormStatus.PUBLISHED) {
        throw new ConflictException(`Form with id '${id}' is not published`)
      }

      return this.copyForm(
        id,
        true,
        form.isInaccessible,
        `${form.slug}-i-breytingu`,
        undefined,
        transaction,
      )
    })
    const formResponse = await this.buildFormResponse(
      await this.findById(copyForm.id),
    )

    if (!formResponse) {
      throw new Error('Error generating form response')
    }

    return formResponse
  }

  private async deleteForm(id: string, form: Form): Promise<FormResponseDto> {
    const hasLiveApplications =
      form.beenPublished &&
      (await this.applicationModel.count({
        where: { formId: id, isTest: false },
      })) > 0

    if (hasLiveApplications) {
      throw new ConflictException(
        `Form '${id}' cannot be deleted because it has been published and has applications tied to it.`,
      )
    }

    try {
      await form.destroy()
    } catch (error) {
      throw new InternalServerErrorException(
        `Unexpected error deleting form '${id}'.`,
      )
    }

    return new FormResponseDto()
  }

  private async deleteDraftApplications(
    formId: string,
    transaction: Transaction,
  ): Promise<string[]> {
    const fileKeys: string[] = []
    const applications = await this.applicationModel.findAll({
      where: { formId, status: ApplicationStatus.DRAFT },
      include: [
        {
          model: Value,
          as: 'values',
          separate: true,
          where: { fieldType: FieldTypesEnum.FILE },
          required: false,
        },
      ],
      transaction,
      lock: Transaction.LOCK.UPDATE,
    })

    for (const application of applications) {
      await this.applicationEventModel.destroy({
        where: { applicationId: application.id },
        transaction,
      })
      fileKeys.push(
        ...(await this.collectApplicationFiles(application, transaction)),
      )
      await application.destroy({ transaction })
    }
    return fileKeys
  }

  private async collectApplicationFiles(
    application: Application,
    transaction: Transaction,
  ): Promise<string[]> {
    const files = getApplicationFiles(application, this.logger)
    for (const { key, valueId } of files) {
      await this.fileService.removeFileReference(key, valueId, transaction)
    }
    return files.map(({ key }) => key)
  }

  private async deleteApplications(id: string): Promise<FormResponseDto> {
    const fileKeys: string[] = []
    try {
      await this.sequelize.transaction(async (transaction) => {
        const applications = await this.applicationModel.findAll({
          where: { formId: id, isTest: true },
          include: [
            {
              model: Value,
              as: 'values',
              where: { fieldType: FieldTypesEnum.FILE },
              required: false,
            },
          ],
          transaction,
        })

        for (const application of applications) {
          fileKeys.push(
            ...(await this.collectApplicationFiles(application, transaction)),
          )
          await application.destroy({ transaction })
        }
      })
      await Promise.all(
        fileKeys.map((key) => this.fileService.deleteFileFromStorage(key)),
      )
    } catch (error) {
      throw new InternalServerErrorException(
        `Unexpected error deleting applications for form '${id}'.`,
      )
    }

    return new FormResponseDto()
  }

  private async findById(id: string, transaction?: Transaction): Promise<Form> {
    if (!transaction) {
      // Registration slots are loaded by a separate query, so both queries
      // must read from the same snapshot to return a consistent form tree.
      return this.sequelize.transaction(
        { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ },
        (snapshot) => this.findById(id, snapshot),
      )
    }

    const form = await this.formModel.findByPk(id, {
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
                      model: RegistrationSlot,
                      as: 'registrationSlots',
                      // Loaded separately because nested column aliases such as
                      // 'sections->screens->fields->registrationSlots.maxParticipantsPerRegistration'
                      // exceed Postgres' 63 character identifier limit and get truncated.
                      separate: true,
                      order: [['created', 'ASC']],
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
      ],
      transaction,
    })

    if (!form) {
      throw new NotFoundException(`Form with id '${id}' not found`)
    }

    return form
  }

  private async buildFormResponse(form: Form): Promise<FormResponseDto> {
    const response: FormResponseDto = {
      form: await this.setArrays(form),
      fieldTypes: await this.getFieldTypes(form.organizationId),
      certificationTypes: await this.getCertificationTypes(form.organizationId),
      applicantTypes: await this.getApplicantTypes(),
      listTypes: await this.getListTypes(form.organizationId),
      submissionUrls: await this.getSubmissionUrls(form.organizationId),
      organizationDelegations: await this.getOrganizationDelegations(
        form.organizationId,
      ),
    }

    if (form.sectionInfo) {
      const cs = form.sectionInfo
      cs.title ??= { is: '', en: '' }
      cs.confirmationHeader ??= { is: '', en: '' }
      cs.confirmationText ??= { is: '', en: '' }
      cs.additionalInfo ??= []
      cs.additionalPremises ??= []
    }

    return response
  }

  private async getOrganizationDelegations(
    organizationId: string,
  ): Promise<string[]> {
    const organization = await this.organizationModel.findByPk(organizationId)
    return organization?.delegations ?? []
  }

  private async getSubmissionUrls(organizationId: string): Promise<string[]> {
    const forms = await this.formModel.findAll({
      attributes: ['submissionServiceUrl'],
      where: { organizationId },
    })

    const urls = forms
      .map((f) => f.submissionServiceUrl ?? '')
      .map((u) => u.trim())
      .filter((u) => u.length > 0 && u !== 'zendesk')

    // Return unique values preserving insertion order
    return Array.from(new Set(urls))
  }

  private async getApplicantTypes(): Promise<ApplicantType[]> {
    const applicantTypes = ApplicantTypes

    return applicantTypes
  }

  private async getCertificationTypes(
    organizationId: string,
  ): Promise<CertificationType[]> {
    const commonCertificationTypes = CertificationTypes.filter(
      (certificationType) => certificationType.isCommon,
    )

    const organization = await this.organizationModel.findByPk(organizationId, {
      include: [OrganizationPermission],
    })

    const uncommonCertificationTypes = CertificationTypes.filter(
      (certificationType) =>
        organization?.organizationPermissions?.some(
          (item) => item.permission === certificationType.id,
        ),
    )

    const organizationCertificationTypes = commonCertificationTypes.concat(
      uncommonCertificationTypes,
    )

    return organizationCertificationTypes
  }

  private async getFieldTypes(organizationId: string): Promise<FieldType[]> {
    const commonFieldTypes = FieldTypes.filter(
      (fieldType) => fieldType.isCommon,
    )

    const organization = await this.organizationModel.findByPk(organizationId, {
      include: [OrganizationPermission],
    })

    const uncommonFieldTypes = FieldTypes.filter((fieldType) =>
      organization?.organizationPermissions?.some(
        (item) => item.permission === fieldType.id,
      ),
    )

    const organizationFieldTypes = commonFieldTypes.concat(uncommonFieldTypes)

    organizationFieldTypes.map((fieldType) => {
      ;(fieldType.fieldSettings = FieldSettingsFactory.getDefaultSettings(
        fieldType.id,
      )),
        (fieldType.values = [
          {
            id: randomUUID(),
            order: 0,
            json: ValueTypeFactory.getClass(fieldType.id, new ValueType()),
            events: [],
          },
        ])
    })

    return organizationFieldTypes
  }

  private async getListTypes(organizationId: string): Promise<ListType[]> {
    const commonListTypes = ListTypes.filter((listType) => listType.isCommon)

    const organization = await this.organizationModel.findByPk(organizationId, {
      include: [OrganizationPermission],
    })

    const uncommonListTypes = ListTypes.filter(
      (listType) =>
        !listType.isCommon &&
        organization?.organizationPermissions?.some(
          (item) => item.permission === listType.id,
        ),
    )

    const organizationListTypes = commonListTypes.concat(uncommonListTypes)

    return organizationListTypes
  }

  private async setArrays(form: Form): Promise<FormDto> {
    const formKeys = [
      'id',
      'organizationId',
      'organizationNationalId',
      'organizationDisplayName',
      'name',
      'slug',
      'invalidationDate',
      'created',
      'modified',
      'isTranslated',
      'hasPayment',
      'beenPublished',
      'status',
      'draftDaysToLive',
      'submissionDaysToLive',
      'derivedFrom',
      'allowProceedOnValidationFail',
      'isInaccessible',
      'validateEligibility',
      'enableApplicationPdfDownload',
      'zendeskInternal',
      'submissionServiceUrl',
      'zendeskBrandId',
      'hasSummaryScreen',
      'sectionInfo',
      'dependencies',
      'delegations',
    ]
    const formDto: FormDto = Object.assign(
      defaults(
        pick(form, formKeys),
        zipObject(formKeys, Array(formKeys.length).fill(null)),
      ),
      {
        certificationTypes: [],
        urls: [],
        sections: [],
        screens: [],
        fields: [],
        organizationZendeskInstance: {
          zendeskInstance: '',
          zendeskBrandId: '',
        } as OrganizationZendeskInstanceDto,
      },
    ) as FormDto

    const certificationKeys = ['id', 'certificationTypeId']
    form.formCertificationTypes?.map((formCertification) => {
      formDto.certificationTypes?.push(
        defaults(
          pick(formCertification, certificationKeys),
          zipObject(
            certificationKeys,
            Array(certificationKeys.length).fill(null),
          ),
        ) as FormCertificationTypeDto,
      )
    })

    const sectionKeys = [
      'id',
      'name',
      'created',
      'modified',
      'sectionType',
      'displayOrder',
      'waitingText',
      'isHidden',
      'isCompleted',
    ]
    const screenKeys = [
      'id',
      'identifier',
      'sectionId',
      'name',
      'created',
      'modified',
      'displayOrder',
      'isHidden',
      'multiMax',
      'isMulti',
      'shouldValidate',
      'inputFieldIds',
    ]
    const fieldKeys = [
      'id',
      'identifier',
      'screenId',
      'name',
      'created',
      'modified',
      'displayOrder',
      'informationText',
      'tooltip',
      'isHidden',
      'isPartOfMultiset',
      'fieldType',
      'list',
      'registrationSlots',
      'isRequired',
      'fieldSettings',
    ]
    form.sections?.map((section) => {
      formDto.sections?.push(
        defaults(
          pick(section, sectionKeys),
          zipObject(sectionKeys, Array(sectionKeys.length).fill(null)),
        ) as SectionDto,
      )
      section.screens?.map((screen) => {
        formDto.screens?.push(
          defaults(
            pick(screen, screenKeys),
            zipObject(screenKeys, Array(screenKeys.length).fill(null)),
          ) as ScreenDto,
        )
        screen.fields?.map((field) => {
          formDto.fields?.push(
            Object.assign(
              defaults(
                pick(field, fieldKeys),
                zipObject(fieldKeys, Array(fieldKeys.length).fill(null)),
              ),
              {
                fieldSettings: FieldSettingsFactory.getClass(
                  field.fieldType,
                  field.fieldSettings,
                ),
              },
            ) as FieldDto,
          )
        })
      })
    })

    const organization = await this.organizationModel.findByPk(
      form.organizationId,
    )
    formDto.organizationZendeskInstance.zendeskInstance =
      organization?.zendeskInstance ?? ''
    formDto.organizationZendeskInstance.zendeskBrandId =
      form.zendeskBrandId ?? ''

    return formDto
  }

  private async createFormTemplate(form: Form): Promise<void> {
    await this.sectionModel.bulkCreate([
      {
        formId: form.id,
        sectionType: SectionTypes.PREMISES,
        displayOrder: 0,
        name: { is: 'Gagnaöflun', en: 'Data collection' },
      } as Section,
      {
        formId: form.id,
        sectionType: SectionTypes.PARTIES,
        displayOrder: 1,
        name: { is: 'Aðilar', en: 'Parties' },
      } as Section,
      {
        formId: form.id,
        sectionType: SectionTypes.SUMMARY,
        displayOrder: 9911,
        name: { is: 'Yfirlit', en: 'Summary' },
      } as Section,

      {
        formId: form.id,
        sectionType: SectionTypes.COMPLETED,
        displayOrder: 9931,
        name: { is: 'Staðfesting', en: 'Confirmation' },
      } as Section,
    ])

    const paymentSection = await this.sectionModel.create({
      formId: form.id,
      sectionType: SectionTypes.PAYMENT,
      displayOrder: 9921,
      name: { is: 'Greiðsla', en: 'Payment' },
    } as Section)

    await this.screenModel.create({
      sectionId: paymentSection.id,
      displayOrder: 0,
      name: { is: 'Greiðslusíða', en: 'Payment screen' },
    } as Screen)

    const inputSection = await this.sectionModel.create({
      formId: form.id,
      sectionType: SectionTypes.INPUT,
      displayOrder: 2,
      name: { is: 'Kafli', en: 'Section' },
    } as Section)

    const inputScreen = await this.screenModel.create({
      sectionId: inputSection.id,
      displayOrder: 0,
      name: { is: 'Innsláttarskjár', en: 'Input screen' },
    } as Screen)

    await this.fieldModel.create({
      screenId: inputScreen.id,
      fieldType: FieldTypesEnum.TEXTBOX,
      displayOrder: 0,
      name: { is: 'Textainnsláttur', en: 'Text input' },
    } as Field)
  }

  private getDependencyIds(form: Form): Set<string> {
    return new Set(
      form.sections.flatMap((section) => [
        section.id,
        ...section.screens.flatMap((screen) => [
          screen.id,
          ...screen.fields.flatMap((field) => [
            field.id,
            ...(field.list ?? []).map((item) => item.id),
          ]),
        ]),
      ]),
    )
  }

  private filterValidDependencies(form: Form): Dependency[] {
    const dependencyIds = this.getDependencyIds(form)
    const applicantParents = this.getApplicantDependencyParents(form)
    return (form.dependencies ?? [])
      .filter(
        ({ parentProp }) =>
          dependencyIds.has(parentProp) || applicantParents.has(parentProp),
      )
      .map((dependency) => ({
        ...dependency,
        childProps: dependency.childProps.filter((prop) =>
          dependencyIds.has(prop),
        ),
      }))
      .filter((dependency) => dependency.childProps.length > 0)
  }

  private getApplicantDependencyParents(form: Form): Set<string> {
    return new Set(
      form.sections
        .filter((section) => section.sectionType === SectionTypes.PARTIES)
        .flatMap((section) => section.screens ?? [])
        .flatMap((screen) => screen.fields ?? [])
        .flatMap((field) => {
          const type = field.fieldSettings?.applicantType
          return field.fieldType === FieldTypesEnum.APPLICANT &&
            type &&
            isApplicantDependencyParent(type)
            ? [type]
            : []
        }),
    )
  }

  private async cleanDependencies(form: Form): Promise<Form> {
    if (isEqual(form.dependencies ?? [], this.filterValidDependencies(form))) {
      return form
    }

    return this.sequelize.transaction(async (transaction) => {
      const lockedForm = await this.formModel.findByPk(form.id, {
        attributes: ['id'],
        lock: Transaction.LOCK.UPDATE,
        transaction,
      })
      if (!lockedForm) {
        throw new NotFoundException(`Form with id '${form.id}' not found`)
      }

      const currentForm = await this.findById(form.id, transaction)
      const dependencies = this.filterValidDependencies(currentForm)
      if (!isEqual(currentForm.dependencies ?? [], dependencies)) {
        currentForm.dependencies = dependencies
        await currentForm.save({ fields: ['dependencies'], transaction })
      }
      return currentForm
    })
  }

  private async updateDependencies(
    oldId: string,
    newId: string,
    deps: Dependency[],
  ): Promise<Dependency[]> {
    if (!deps || deps.length === 0) return []
    for (const dep of deps) {
      if (dep.parentProp === oldId) {
        dep.parentProp = newId
      }
      dep.childProps = dep.childProps.map((s) => s.replaceAll(oldId, newId))
    }
    return deps
  }

  private async copyForm(
    id: string,
    isDerived: boolean,
    isBeingArchived: boolean,
    slug: string,
    destinationOrganization: Organization | undefined,
    transaction?: Transaction,
    sourceForm?: Form,
  ): Promise<Form> {
    const existingForm = sourceForm ?? (await this.findById(id, transaction))
    if (!existingForm) {
      throw new NotFoundException(`Form with id '${id}' not found`)
    }

    if (existingForm.status === FormStatus.PUBLISHED_BEING_CHANGED) {
      throw new Error(
        `Cannot copy form that is in status ${FormStatus.PUBLISHED_BEING_CHANGED}`,
      )
    }

    const copyToDifferentOrganization = destinationOrganization !== undefined

    let deps = this.filterValidDependencies(existingForm)

    const newForm = existingForm.toJSON()
    newForm.id = uuidV4()
    newForm.status = isDerived
      ? FormStatus.PUBLISHED_BEING_CHANGED
      : FormStatus.IN_DEVELOPMENT
    newForm.slug = slug
    newForm.created = new Date()
    newForm.modified = new Date()
    newForm.derivedFrom = isDerived ? existingForm.id : null
    newForm.identifier = isDerived ? existingForm.identifier : uuidV4()
    newForm.beenPublished = false
    newForm.sectionInfo = existingForm.sectionInfo
    newForm.isInaccessible = isBeingArchived
    newForm.invalidationDate = isBeingArchived
      ? undefined
      : existingForm.invalidationDate
    newForm.organizationNationalId = copyToDifferentOrganization
      ? destinationOrganization.nationalId
      : existingForm.organizationNationalId
    newForm.organizationId = copyToDifferentOrganization
      ? destinationOrganization.id
      : existingForm.organizationId
    newForm.organizationDisplayName = copyToDifferentOrganization
      ? { is: '', en: '' }
      : existingForm.organizationDisplayName
    newForm.submissionServiceUrl = copyToDifferentOrganization
      ? ''
      : existingForm.submissionServiceUrl
    newForm.zendeskBrandId = copyToDifferentOrganization
      ? ''
      : existingForm.zendeskBrandId
    newForm.zendeskInternal = copyToDifferentOrganization
      ? false
      : existingForm.zendeskInternal
    newForm.lastModifiedBy = copyToDifferentOrganization
      ? undefined
      : existingForm.lastModifiedBy
    newForm.delegations = copyToDifferentOrganization
      ? []
      : existingForm.delegations

    const sections: Section[] = []
    const screens: Screen[] = []
    const fields: Field[] = []
    const currencyFieldIds = new Map<string, string>()
    const copiedFieldIds = new Map<string, string>()
    const listItems: ListItem[] = []
    const registrationSlots: RegistrationSlot[] = []
    const formCertificationTypes: FormCertificationType[] = []

    for (const section of existingForm.sections) {
      const newSection = section.toJSON()
      newSection.id = uuidV4()
      newSection.identifier = section.identifier
      newSection.formId = newForm.id
      newSection.created = new Date()
      newSection.modified = new Date()
      deps = await this.updateDependencies(section.id, newSection.id, deps)
      sections.push(newSection)
      for (const screen of section.screens) {
        const newScreen = screen.toJSON()
        newScreen.id = uuidV4()
        newScreen.identifier = screen.identifier
        newScreen.sectionId = newSection.id
        newScreen.created = new Date()
        newScreen.modified = new Date()
        deps = await this.updateDependencies(screen.id, newScreen.id, deps)
        screens.push(newScreen)
        for (const field of screen.fields) {
          const newField = field.toJSON()
          newField.id = uuidV4()
          copiedFieldIds.set(field.id, newField.id)
          if (field.fieldType === FieldTypesEnum.ISK_NUMBERBOX) {
            currencyFieldIds.set(field.id, newField.id)
          }
          newField.identifier = field.identifier
          newField.screenId = newScreen.id
          newField.created = new Date()
          newField.modified = new Date()
          fields.push(newField)
          deps = await this.updateDependencies(field.id, newField.id, deps)
          if (field.list) {
            for (const listItem of field.list) {
              const newListItem = listItem.toJSON()
              newListItem.id = uuidV4()
              newListItem.identifier = listItem.identifier
              newListItem.fieldId = newField.id
              newListItem.created = new Date()
              newListItem.modified = new Date()
              deps = await this.updateDependencies(
                listItem.id,
                newListItem.id,
                deps,
              )
              listItems.push(newListItem)
            }
          }
          for (const registrationSlot of field.registrationSlots ?? []) {
            const newRegistrationSlot = registrationSlot.toJSON()
            newRegistrationSlot.id = uuidV4()
            newRegistrationSlot.fieldId = newField.id
            newRegistrationSlot.created = new Date()
            newRegistrationSlot.modified = new Date()
            registrationSlots.push(newRegistrationSlot)
          }
        }
      }
    }
    for (const field of fields) {
      if (field.fieldSettings?.inputFieldIds) {
        field.fieldSettings = {
          ...field.fieldSettings,
          inputFieldIds: field.fieldSettings.inputFieldIds.flatMap(
            (fieldId) => {
              const copiedFieldId = copiedFieldIds.get(fieldId)
              return copiedFieldId ? [copiedFieldId] : []
            },
          ),
        }
      }
      if (
        field.fieldType !== FieldTypesEnum.ISK_SUMBOX ||
        !field.fieldSettings?.fieldsToSum
      ) {
        continue
      }

      field.fieldSettings = {
        ...field.fieldSettings,
        fieldsToSum: field.fieldSettings.fieldsToSum.flatMap((fieldId) => {
          const copiedFieldId = currencyFieldIds.get(fieldId)
          return copiedFieldId ? [copiedFieldId] : []
        }),
      }
    }
    for (const screen of screens) {
      screen.inputFieldIds = (screen.inputFieldIds ?? []).flatMap((fieldId) => {
        const copiedFieldId = copiedFieldIds.get(fieldId)
        return copiedFieldId ? [copiedFieldId] : []
      })
    }
    newForm.dependencies = deps

    const destinationCertificationTypeIds = copyToDifferentOrganization
      ? new Set(
          (await this.getCertificationTypes(newForm.organizationId)).map(
            (certificationType) => certificationType.id,
          ),
        )
      : undefined

    if (existingForm.formCertificationTypes) {
      for (const certificationType of existingForm.formCertificationTypes) {
        if (
          destinationCertificationTypeIds &&
          !destinationCertificationTypeIds.has(
            certificationType.certificationTypeId,
          )
        ) {
          continue
        }

        const newFormCertificationType = certificationType.toJSON()
        newFormCertificationType.id = uuidV4()
        newFormCertificationType.formId = newForm.id
        newFormCertificationType.created = new Date()
        newFormCertificationType.modified = new Date()
        formCertificationTypes.push(newFormCertificationType)
      }
    }

    const createCopy = async (transaction: Transaction) => {
      await this.formModel.create(newForm, { transaction })
      await this.sectionModel.bulkCreate(sections, { transaction })
      await this.screenModel.bulkCreate(screens, { transaction })
      await this.fieldModel.bulkCreate(fields, { transaction })
      await this.listItemModel.bulkCreate(listItems, { transaction })
      await this.registrationSlotModel.bulkCreate(registrationSlots, {
        transaction,
      })
      await this.formCertificationTypeModel.bulkCreate(formCertificationTypes, {
        transaction,
      })
    }

    try {
      if (transaction) {
        await createCopy(transaction)
      } else {
        await this.sequelize.transaction(createCopy)
      }
    } catch (error) {
      if (this.isSlugUniqueConstraintError(error)) {
        throw error
      }

      this.logger.error(`Failed to copy form '${id}'`, error)
      throw new InternalServerErrorException(
        `Unexpected error copying form '${id}'`,
      )
    }

    return newForm
  }

  private mapFormToJsonSample(form: Form): ApplicationJsonDto {
    const fields: ApplicationJsonFieldDto[] = (form.sections ?? [])
      .flatMap((section) => section.screens ?? [])
      .flatMap((screen) =>
        (screen.fields ?? []).map((field) => ({
          field,
          screenIdentifier: screen.identifier,
          screenTitle: screen.name,
          isMulti: screen.isMulti,
        })),
      )
      .filter(({ field }) => field.fieldType !== FieldTypesEnum.MESSAGE)
      .map(({ field, screenIdentifier, screenTitle, isMulti }) => {
        const jsonField = new ApplicationJsonFieldDto()
        jsonField.identifier = field.identifier
        jsonField.screenIdentifier = screenIdentifier
        jsonField.screenTitle = screenTitle
        jsonField.fieldTitle = field.name
        jsonField.fieldType = field.fieldType

        const settings = new ApplicationJsonFieldSettingsDto()
        if (field.fieldType === FieldTypesEnum.NUMBERBOX) {
          settings.isDecimal = field.fieldSettings?.isDecimal ?? false
        }
        if (field.fieldType === FieldTypesEnum.APPLICANT) {
          settings.applicantType = field.fieldSettings?.applicantType
        }
        if (field.fieldType === FieldTypesEnum.ASSETS) {
          settings.assetType = field.fieldSettings?.assetType
        }
        if (field.fieldType === FieldTypesEnum.FAMILY) {
          settings.familyType = field.fieldSettings?.familyType
        }
        if (
          settings.isDecimal !== undefined ||
          settings.applicantType !== undefined ||
          settings.assetType !== undefined ||
          settings.familyType !== undefined
        ) {
          jsonField.fieldSettings = settings
        }

        const isCheckboxGroup =
          field.fieldType === FieldTypesEnum.CHECKBOX &&
          field.fieldSettings?.isCheckboxGroup
        const shaped =
          ValueTypeFactory.getClass(
            field.fieldType,
            new ValueType(),
            isCheckboxGroup ? field.fieldSettings : undefined,
          ) ?? {}
        const exampleJson = this.fillValueTypeExamples(
          shaped,
          field.fieldType === FieldTypesEnum.ASSETS
            ? field.fieldSettings?.assetType
            : undefined,
          field.fieldType === FieldTypesEnum.NUMBERBOX
            ? field.fieldSettings?.isDecimal
            : undefined,
          field.fieldType === FieldTypesEnum.FAMILY
            ? field.fieldSettings?.familyType
            : undefined,
        )
        const shouldPopulate =
          field.fieldSettings?.shouldPopulate &&
          supportsPopulation(field) &&
          form.submissionServiceUrl !== 'zendesk' &&
          (!(isMulti && field.isPartOfMultiset) ||
            supportsMultisetPopulation(field))
        const mock = shouldPopulate
          ? getPopulationMock(field.fieldType, field.fieldSettings?.assetType)
          : undefined
        if (isCheckboxGroup) {
          jsonField.values = (field.list ?? []).map((item, order) => {
            const labelMetadata = getApplicationValueDisplayMetadata(
              field.fieldType,
              { label: item.label },
            )
            return {
              order,
              json: {
                checkboxValue: item.isSelected ?? false,
                value: item.value,
              },
              ...(labelMetadata && { displayMetadata: labelMetadata }),
            }
          })
        } else if (field.fieldType === FieldTypesEnum.REGISTRATION) {
          jsonField.values = registrationSampleValues()
        } else if (mock) {
          const population = parsePopulation(
            mock,
            field.fieldType,
            field.fieldSettings?.assetType,
          )
          const transient = usesTransientPopulationOptions(field)
          const items = transient
            ? population.items.slice(0, 1)
            : population.items
          jsonField.values = items.map(({ value, displayMetadata }, order) => {
            const labelMetadata = getApplicationValueDisplayMetadata(
              field.fieldType,
              displayMetadata,
            )
            return {
              order,
              json: {
                ...value,
                ...(field.fieldType === FieldTypesEnum.FILE && {
                  s3Key: exampleJson.s3Key,
                }),
                ...(field.fieldType === FieldTypesEnum.CHECKBOX && {
                  checkboxValue: order === 0,
                }),
              },
              ...(labelMetadata && { displayMetadata: labelMetadata }),
              ...(field.fieldType !== FieldTypesEnum.CHECKBOX &&
                field.fieldType !== FieldTypesEnum.FILE &&
                !transient &&
                Object.keys(displayMetadata).length > 0 && { displayMetadata }),
            }
          })
        } else {
          jsonField.values = [{ order: 0, json: exampleJson }]
        }
        return jsonField
      })

    const jsonSample = new ApplicationJsonDto()
    jsonSample.id = uuidV4()
    jsonSample.organizationNationalId = form.organizationNationalId ?? ''
    jsonSample.slug = form.slug ?? ''
    jsonSample.formName = form.name
    jsonSample.isTest = true
    jsonSample.status = 'COMPLETED'
    jsonSample.submittedAt = new Date()
    jsonSample.fields = fields

    return jsonSample
  }

  private fillValueTypeExamples(
    partial: Partial<ValueType>,
    assetType?: string,
    isDecimal?: boolean,
    familyType?: string,
  ): ValueType {
    const assetValueTypes =
      assetType === AssetTypes.REAL_ESTATE
        ? ['address', 'postalCode', 'municipality', 'propertyNumber']
        : assetType === AssetTypes.VEHICLE
        ? ['registrationNumber', 'model', 'color']
        : undefined
    const familyValueTypes =
      familyType === FamilyTypes.SPOUSE
        ? ['nationalId', 'name', 'maritalStatus']
        : familyType === FamilyTypes.APPLICANT_INFO ||
          familyType === FamilyTypes.CHILD ||
          familyType === FamilyTypes.NATIONAL_ID_ESTATE
        ? ['nationalId', 'name']
        : undefined
    const valueTypes = assetValueTypes ?? familyValueTypes
    const v = (valueTypes ? pick(partial, valueTypes) : partial) as any

    if ('text' in v) v.text = 'Dæmi texti'
    if ('number' in v) v.number = isDecimal ? 17.5 : 17
    if ('date' in v) v.date = new Date('2026-01-01')
    if ('label' in v) v.label = { is: 'Dæmi', en: 'Example' }
    if ('value' in v) v.value = 'example_value'

    if ('nationalId' in v) v.nationalId = '0101302399'
    if ('name' in v) v.name = 'Test Nafn'
    if ('address' in v) v.address = 'Dæmigata 1'
    if ('postalCode' in v) v.postalCode = '101'
    if ('municipality' in v) v.municipality = 'Reykjavík'
    if ('jobTitle' in v) v.jobTitle = 'Developer'
    if ('altName' in v) v.altName = 'Aukanafn'
    if ('maritalStatus' in v) v.maritalStatus = 'Gift/ur'

    if ('homestayNumber' in v) v.homestayNumber = 'HOMESTAY-123'
    if ('propertyNumber' in v) v.propertyNumber = 'F1234567'

    if ('registrationNumber' in v) v.registrationNumber = 'ABC123'
    if ('model' in v) v.model = 'Tesla Model S'
    if ('color' in v) v.color = { is: 'Rauður', en: 'Red' }

    if ('totalDays' in v) v.totalDays = 10
    if ('totalAmount' in v) v.totalAmount = 5000
    if ('year' in v) v.year = 2026
    if ('isNullReport' in v) v.isNullReport = false

    if ('months' in v) {
      v.months = [{ month: 1, amount: 1000, days: [1, 2, 3] }]
    }

    if ('email' in v) v.email = 'test@example.is'
    if ('iskNumber' in v) v.iskNumber = '12.345'
    if ('checkboxValue' in v) v.checkboxValue = true
    if ('phoneNumber' in v) v.phoneNumber = '+3545551234'
    if ('bankAccount' in v) v.bankAccount = '0000-00-000000'

    if ('time' in v) v.time = '12:34'
    if ('s3Key' in v)
      v.s3Key = [
        'fd1db740-910d-40cd-aa25-d2fb0161261c/d36f7461-3ac5-4702-b292-b638fed83038_nafn-a-skra.pdf',
      ]

    if ('paymentCode' in v) v.paymentCode = 'PAYMENT-CODE-123'
    if ('applicantType' in v) v.applicantType = 'INDIVIDUAL'
    if ('isLoggedInUser' in v) v.isLoggedInUser = true

    return v as ValueType
  }
}
