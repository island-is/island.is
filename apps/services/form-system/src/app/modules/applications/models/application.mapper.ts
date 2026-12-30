import {
  ApplicationEvents,
  ApplicationStatus,
  applyApplicantDependencySelections,
  FieldTypesEnum,
  getHiddenMultisetFieldIds,
  getEarlierScreens,
  getApplicationValueDisplayMetadata,
  isApplicantDependencyParent,
  isDependencyTargetVisible,
  SectionTypes,
  supportsMultisetPopulation,
} from '@island.is/form-system/shared'
import type { Locale } from '@island.is/shared/types'
import { Injectable } from '@nestjs/common'
import { Dependency } from '../../../dataTypes/dependency.model'
import { FieldDto } from '../../fields/models/dto/field.dto'
import { Field } from '../../fields/models/field.model'
import { Form } from '../../forms/models/form.model'
import { ListItemDto } from '../../listItems/models/dto/listItem.dto'
import { ScreenDto } from '../../screens/models/dto/screen.dto'
import { SectionDto } from '../../sections/models/dto/section.dto'
import { Application } from './application.model'
import { ApplicationAdminDto } from './dto/admin/applicationAdmin.dto'
import { ApplicationDto } from './dto/application.dto'
import {
  ApplicationJsonDto,
  ApplicationJsonFieldDto,
  ApplicationJsonFieldSettingsDto,
  ApplicationJsonValueDto,
} from './dto/application.json.dto'
import { MyPagesApplicationResponseDto } from './dto/myPagesApplication.response.dto'
import { ValueDto } from './dto/value.dto'
import { SectionInfo } from '../../../../app/dataTypes/sectionInfo.model'
import { LanguageType } from '../../../../app/dataTypes/languageType.model'
import { getApplicationFieldItems } from '../../../../utils/applicationFieldGroups'

@Injectable()
export class ApplicationMapper {
  mapFormToApplicationDto(
    form: Form,
    application: Application,
    loginTypes?: readonly string[],
  ): ApplicationDto {
    const dependencies =
      loginTypes && application.dependencies
        ? applyApplicantDependencySelections(
            application.dependencies,
            loginTypes,
          )
        : application.dependencies
    const applicantTargets = new Set(
      (dependencies ?? []).flatMap((dependency) =>
        isApplicantDependencyParent(dependency?.parentProp)
          ? dependency.childProps ?? []
          : [],
      ),
    )
    const normalizedSectionInfo: SectionInfo = {
      title: form.sectionInfo?.title ?? { is: '', en: '' },
      confirmationHeader: form.sectionInfo?.confirmationHeader ?? {
        is: '',
        en: '',
      },
      confirmationText: form.sectionInfo?.confirmationText ?? {
        is: '',
        en: '',
      },
      additionalInfo: form.sectionInfo?.additionalInfo ?? [],
      additionalPremises: form.sectionInfo?.additionalPremises ?? [],
    }

    const supportsValidation = form.submissionServiceUrl !== 'zendesk'
    const applicationDto: ApplicationDto = {
      id: application.id,
      nationalId: application.nationalId,
      isTest: application.isTest,
      dependencies,
      completed: application.completed,
      status: application.status,
      pruned: application.pruned,
      formId: form.id,
      modified: application.modified,
      slug: form.slug,
      formName: form.name,
      draftFinishedSteps: application.draftFinishedSteps,
      draftTotalSteps: application.draftTotalSteps,
      zendeskInternal: form.zendeskInternal,
      submissionServiceUrl: form.submissionServiceUrl,
      allowProceedOnValidationFail: form.allowProceedOnValidationFail,
      hasPayment: form.hasPayment,
      hasSummaryScreen: form.hasSummaryScreen,
      submittedAt: application.submittedAt,
      events: application.events,
      sections: [],
      certificationTypes: form.formCertificationTypes,
      sectionInfo: normalizedSectionInfo,
      organizationNationalId: form.organizationNationalId,
    }

    form.sections
      ?.filter((section) => {
        if (
          !form.hasSummaryScreen &&
          section.sectionType === SectionTypes.SUMMARY
        ) {
          return false
        }
        if (!form.hasPayment && section.sectionType === SectionTypes.PAYMENT) {
          return false
        }
        return true
      })
      .map((section) => {
        const sectionHidden = this.isHidden(section.id, dependencies)
        const hideSectionChildren =
          sectionHidden && applicantTargets.has(section.id)
        applicationDto.sections?.push({
          id: section.id,
          name: section.name,
          sectionType: section.sectionType,
          displayOrder: section.displayOrder,
          waitingText: section.waitingText,
          isHidden: sectionHidden,
          isCompleted: this.isCompleted(section.id, application.completed),
          screens: section.screens?.map((screen) => {
            const screenHidden =
              hideSectionChildren ||
              this.isHidden(
                screen.id,
                dependencies,
                section.sectionType,
                screen.fields,
              )
            const hideScreenChildren =
              hideSectionChildren ||
              (screenHidden && applicantTargets.has(screen.id))
            return {
              id: screen.id,
              identifier: screen.identifier,
              sectionId: screen.sectionId,
              name: screen.name,
              displayOrder: screen.displayOrder,
              multiMax: screen.multiMax,
              isMulti: screen.isMulti,
              shouldValidate: supportsValidation && screen.shouldValidate,
              inputFieldIds: screen.inputFieldIds,
              screenError: {
                hasError: false,
                title: { is: '', en: '' },
                message: { is: '', en: '' },
              },
              isHidden: screenHidden,
              isCompleted: this.isCompleted(screen.id, application.completed),
              fields: screen.fields?.map((field) => {
                return {
                  id: field.id,
                  identifier: field.identifier,
                  screenId: field.screenId,
                  name: field.name,
                  displayOrder: field.displayOrder,
                  informationText: field.informationText,
                  tooltip: field.tooltip,
                  isPartOfMultiset:
                    field.fieldType === FieldTypesEnum.CHECKBOX &&
                    field.fieldSettings?.isCheckboxGroup
                      ? false
                      : field.isPartOfMultiset,
                  fieldType: field.fieldType,
                  isRequired: field.isRequired,
                  fieldSettings:
                    field.fieldSettings?.shouldPopulate &&
                    (form.submissionServiceUrl === 'zendesk' ||
                      (screen.isMulti &&
                        field.isPartOfMultiset &&
                        !supportsMultisetPopulation(field)))
                      ? { ...field.fieldSettings, shouldPopulate: false }
                      : field.fieldSettings,
                  isHidden:
                    hideScreenChildren || this.isHidden(field.id, dependencies),
                  list: field.list?.map((list) => {
                    return {
                      id: list.id,
                      label: list.label,
                      tooltip: list.tooltip,
                      subLabel: list.subLabel,
                      displayOrder: list.displayOrder,
                      value: list.value,
                      isSelected: list.isSelected,
                      isRequired: list.isRequired,
                    } as ListItemDto
                  }),
                  values: field.values?.map((value) => {
                    return {
                      id: value.id,
                      order: value.order,
                      json: value.json,
                      displayMetadata: value.displayMetadata,
                    } as ValueDto
                  }),
                } as FieldDto
              }),
            } as ScreenDto
          }),
        } as SectionDto)
      })
    return applicationDto
  }

  mapApplicationToApplicationMinimalDto(
    application: Application,
    form: Form | null,
  ): ApplicationDto {
    const applicationMinimalDto: ApplicationDto = {
      id: application.id,
      isTest: application.isTest,
      dependencies: application.dependencies,
      completed: application.completed,
      status: application.status,
      pruned: application.pruned,
      formId: form?.id,
      slug: form?.slug,
      formName: form?.name,
      allowProceedOnValidationFail: form?.allowProceedOnValidationFail,
      hasPayment: form?.hasPayment,
      hasSummaryScreen: form?.hasSummaryScreen,
      submittedAt: application.submittedAt,
      events: application.events?.map((event) => {
        return {
          created: event.created,
          eventType: event.eventType,
        }
      }),
      files: application.files?.map((file) => {
        return {
          id: file.id,
          order: file.order,
          json: file.json,
        } as ValueDto
      }),
    }
    return applicationMinimalDto
  }

  mapApplicationDtoToApplicationJsonDto(
    applicationDto: ApplicationDto,
  ): ApplicationJsonDto {
    const fields: ApplicationJsonFieldDto[] = (applicationDto.sections ?? [])
      .flatMap((section) => section.screens ?? [])
      .flatMap((screen) =>
        this.mapScreenToApplicationJsonFields(
          screen,
          applicationDto.dependencies,
        ),
      )

    const jsonDto = new ApplicationJsonDto()
    jsonDto.id = applicationDto.id ?? ''
    jsonDto.organizationNationalId = applicationDto.organizationNationalId ?? ''
    jsonDto.slug = applicationDto.slug ?? ''
    jsonDto.formName = applicationDto.formName
    jsonDto.isTest = applicationDto.isTest ?? false
    jsonDto.status = applicationDto.status ?? ''
    jsonDto.submittedAt = applicationDto.submittedAt ?? null
    jsonDto.fields = fields

    return jsonDto
  }

  mapScreenToApplicationJsonFields(
    screen: ScreenDto,
    dependencies?: Dependency[],
    selectedIds?: ReadonlySet<string>,
  ): ApplicationJsonFieldDto[] {
    const hiddenFieldsByIndex = new Map<number, Set<string>>()
    return (screen.fields ?? [])
      .filter((field) => !field.isHidden)
      .filter((field) => !selectedIds || selectedIds.has(field.id))
      .filter((field) => field.fieldType !== FieldTypesEnum.MESSAGE)
      .map((field) => ({
        ...field,
        values: screen.isMulti
          ? field.values?.filter((_, index) => {
              let hiddenFields = hiddenFieldsByIndex.get(index)
              if (!hiddenFields) {
                hiddenFields = getHiddenMultisetFieldIds(
                  screen,
                  dependencies,
                  index,
                )
                hiddenFieldsByIndex.set(index, hiddenFields)
              }
              return !hiddenFields.has(field.id)
            })
          : field.values,
      }))
      .filter((field) => (field.values?.length ?? 0) > 0)
      .map((field) =>
        this.mapFieldToApplicationJsonField(
          field,
          screen.identifier,
          screen.name,
        ),
      )
  }

  mapScreenToNotificationFields(
    screen: ScreenDto,
    dependencies?: Dependency[],
    selectedIds?: ReadonlySet<string>,
  ): ApplicationJsonFieldDto[] {
    return this.mapScreenToApplicationJsonFields(
      screen,
      dependencies,
      selectedIds,
    ).map((field) => ({
      ...field,
      values: field.values.map((value) => ({
        ...value,
        json: Object.fromEntries(
          Object.entries(value.json).filter(([, property]) => property != null),
        ),
      })),
    }))
  }

  mapConnectedFieldsToApplicationJsonFields(
    application: ApplicationDto,
    screenId: string,
    inputFieldIds: readonly string[],
  ): ApplicationJsonFieldDto[] {
    const sections = application.sections ?? []
    const visibleScreenIds = new Set(
      sections
        .filter(
          (section) =>
            !section.isHidden && section.sectionType !== SectionTypes.PARTIES,
        )
        .flatMap((section) => section.screens ?? [])
        .filter((screen) => !screen.isHidden)
        .map((screen) => screen.id),
    )
    const selectedIds = new Set(inputFieldIds)
    return getEarlierScreens(
      screenId,
      sections.flatMap((section) => section.screens ?? []),
      sections,
    )
      .filter((screen) => visibleScreenIds.has(screen.id))
      .flatMap((screen) =>
        this.mapScreenToNotificationFields(
          screen,
          application.dependencies,
          selectedIds,
        ),
      )
  }

  private mapFieldToApplicationJsonField(
    field: FieldDto,
    screenIdentifier: string,
    screenTitle: LanguageType,
  ): ApplicationJsonFieldDto {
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

    const values =
      field.fieldType === FieldTypesEnum.CHECKBOX &&
      field.fieldSettings?.isCheckboxGroup &&
      field.list?.length
        ? getApplicationFieldItems(field).flatMap((item) =>
            (item.values ?? []).map((value) => ({
              ...value,
              displayMetadata: { label: item.name },
            })),
          )
        : field.values ?? []
    jsonField.values = values.map((value) => {
      const jsonValue = new ApplicationJsonValueDto()
      jsonValue.order = value.order
      jsonValue.json = value.json ?? {}
      if (field.fieldType === FieldTypesEnum.REGISTRATION) {
        // The participant id is internal, receivers get the participant details
        const { participantId: _participantId, ...json } = jsonValue.json
        jsonValue.json = json
      }
      if (
        field.fieldType === FieldTypesEnum.CHECKBOX ||
        field.fieldType === FieldTypesEnum.FILE
      ) {
        const displayMetadata = getApplicationValueDisplayMetadata(
          field.fieldType,
          value.displayMetadata,
        )
        if (displayMetadata) jsonValue.displayMetadata = displayMetadata
      } else if (value.displayMetadata != null) {
        jsonValue.displayMetadata = value.displayMetadata
      }
      return jsonValue
    })

    return jsonField
  }

  private isHidden(
    id: string,
    dependencies: Dependency[] | undefined,
    sectionType?: string,
    fields?: Field[],
  ): boolean {
    if (!dependencies) {
      return false
    }

    if (sectionType === SectionTypes.PARTIES && fields && !fields[0]?.values) {
      return true
    }

    const dependencyItems = dependencies.filter((dependency) =>
      dependency?.childProps?.includes(id),
    )

    return !isDependencyTargetVisible(
      dependencyItems,
      (dependency) => dependency.isSelected !== false,
    )
  }

  private isCompleted(id: string, completed: string[] | undefined) {
    if (!completed) {
      return false
    }

    return completed?.includes(id)
  }

  async mapApplicationsToMyPagesApplications(
    applications: Application[],
    locale: Locale,
  ): Promise<MyPagesApplicationResponseDto[]> {
    if (!applications?.length) {
      return []
    }

    const mapped: MyPagesApplicationResponseDto[] = applications.flatMap(
      (app) => {
        if (app.status === ApplicationStatus.DRAFT)
          return [this.draft(app, locale)]
        if (app.status === ApplicationStatus.COMPLETED)
          return [this.completed(app, locale)]
        return [] // flatMap removes these automatically
      },
    )

    // Sort newest first (optional)
    mapped.sort(
      (a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime(),
    )

    return mapped
  }

  private draft(
    app: Application,
    locale: Locale,
  ): MyPagesApplicationResponseDto {
    return {
      id: app.id,
      created: app.created,
      modified: app.modified,
      applicant: app.nationalId,
      assignees: [],
      applicantActors: [],
      state: app.status,
      actionCard: {
        title: app.formName,
        description: '',
        tag: {
          label: app.tagLabel,
          variant: app.tagVariant,
        },
        deleteButton: true,
        history: (app.events ?? [])
          .filter(
            (event) =>
              event.eventType !== ApplicationEvents.APPLICATION_FETCHED,
          )
          .map((event) => {
            return {
              date: event.created,
              log: event.eventMessage[locale],
            }
          }),
        draftFinishedSteps: app.draftFinishedSteps ?? 0,
        draftTotalSteps: app.draftTotalSteps ?? 0,
        displayPruneAt: true,
      },
      pruneAt: app.pruneAt,
      attachments: {},
      typeId: '',
      answers: { approveExternalData: true },
      externalData: {},
      name: app.formName,
      status: app.status,
      pruned: app.pruned,
      formSystemFormSlug: app.formSlug,
      formSystemOrgContentfulId: app.orgContentfulId,
      formSystemOrgSlug: app.orgSlug,
    } as MyPagesApplicationResponseDto
  }

  private completed(
    app: Application,
    locale: Locale,
  ): MyPagesApplicationResponseDto {
    return {
      id: app.id,
      created: app.created,
      modified: app.modified,
      applicant: app.nationalId,
      assignees: [],
      applicantActors: [],
      state: app.status,
      actionCard: {
        title: app.formName,
        description: '',
        tag: {
          label: app.tagLabel,
          variant: app.tagVariant,
        },
        deleteButton: false,
        history: (app.events ?? [])
          .filter(
            (event) =>
              event.eventType !== ApplicationEvents.APPLICATION_FETCHED,
          )
          .map((event) => {
            return {
              date: event.created,
              log: event.eventMessage[locale],
            }
          }),
        draftFinishedSteps: app.draftFinishedSteps ?? 0,
        draftTotalSteps: app.draftTotalSteps ?? 0,
        displayPruneAt: true,
      },
      pruneAt: app.pruneAt,
      attachments: {},
      typeId: '',
      answers: { approveExternalData: true },
      externalData: {},
      name: app.formName,
      status: app.status,
      pruned: app.pruned,
      formSystemFormSlug: app.formSlug,
      formSystemOrgContentfulId: app.orgContentfulId,
      formSystemOrgSlug: app.orgSlug,
    } as MyPagesApplicationResponseDto
  }

  mapApplicationToApplicationAdminDto(
    application: Application,
    locale?: Locale,
  ): ApplicationAdminDto {
    return {
      id: application.id,
      created: application.created,
      modified: application.modified,
      formId: application.formId,
      formName:
        locale === 'is'
          ? application.form?.name?.is
          : application.form?.name?.en,
      formSlug: application.form?.slug,
      applicant: application.nationalId,
      status: application.status,
      state: application.state,
      pruneAt: application.pruneAt,
      pruned: application.pruned,
      institutionNationalId: application.form?.organization?.nationalId,
    }
  }
}
