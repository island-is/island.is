import { Inject, Injectable } from '@nestjs/common'

import {
  ApproveOptions,
  CurrentApplication,
  FAApplication,
  findFamilyStatus,
  FinancialAidRouting,
  getFinancialAidRouting,
  getVeitaTenant,
  SubmitAdditionalDocumentsResult,
  TaxData,
} from '@island.is/application/templates/financial-aid'
import type { Auth, User } from '@island.is/auth-nest-tools'
import { AuthMiddleware } from '@island.is/auth-nest-tools'
import { FeatureFlagService } from '@island.is/nest/feature-flags'
import { Features } from '@island.is/feature-flags'
import {
  ApplicationState,
  Employment,
  FileType,
  HomeCircumstances,
  UserType,
} from '@island.is/financial-aid/shared/lib'
import {
  ApplicationApi,
  FilesApi,
  MunicipalityApi,
  PersonalTaxReturnApi,
} from '@island.is/clients/municipalities-financial-aid'

import { TemplateApiModuleActionProps } from '../../../types'
import { BaseTemplateApiService } from '../../base-template-api.service'
import {
  ApplicationAnswerFile,
  ApplicationTypes,
  ApplicationWithAttachments,
} from '@island.is/application/types'
import { FetchError } from '@island.is/clients/middlewares'
import { messages } from '@island.is/application/templates/financial-aid'
import { TemplateApiError } from '@island.is/nest/problem'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'

import { AttachmentS3Service } from '../../shared/services'
import { fetchVeitaMunicipalitySettings } from './veitaMunicipalitySettings'
import { serializeVeitaDirectTaxPayments } from './veitaDirectTaxPayments'
import {
  copyTaxReturnToApplicationAttachments,
  padPayerNationalIds,
} from './veitaTaxData'
import {
  AdditionalDocumentsValidationError,
  buildVeitaAdditionalDocumentsRequest,
} from './veitaAdditionalDocuments'
import {
  CreateApplicationDocument,
  CreateIslandisApplicationRequest,
  ForIslandisApi,
} from '@island.is/clients/rvk-financial-aid'

type Props = Omit<TemplateApiModuleActionProps, 'application'> & {
  application: FAApplication & ApplicationWithAttachments
}

@Injectable()
export class FinancialAidService extends BaseTemplateApiService {
  constructor(
    private applicationApi: ApplicationApi,
    private rvkApplicationsApi: ForIslandisApi,
    private municipalityApi: MunicipalityApi,
    private personalTaxReturnApi: PersonalTaxReturnApi,
    private filesApi: FilesApi,
    private readonly attachmentService: AttachmentS3Service,
    private readonly featureFlagService: FeatureFlagService,
    @Inject(LOGGER_PROVIDER)
    private readonly logger: Logger,
  ) {
    super(ApplicationTypes.FINANCIAL_AID)
  }

  private applicationApiWithAuth(auth: Auth) {
    return this.applicationApi.withMiddleware(new AuthMiddleware(auth))
  }

  private rvkApplicationsApiWithAuth(auth: Auth) {
    return this.rvkApplicationsApi.withMiddleware(new AuthMiddleware(auth))
  }

  private municipalityApiWithAuth(auth: Auth) {
    return this.municipalityApi.withMiddleware(new AuthMiddleware(auth))
  }

  personalTaxReturnApiWithAuth(auth: Auth) {
    return this.personalTaxReturnApi.withMiddleware(new AuthMiddleware(auth))
  }

  private filesApiWithAuth(auth: Auth) {
    return this.filesApi.withMiddleware(new AuthMiddleware(auth))
  }

  private handle404(error: FetchError) {
    if (error.status === 404) {
      return null
    }
    throw new TemplateApiError(
      {
        title: messages.serviceErrors.veita.title,
        summary: messages.serviceErrors.veita.summary,
      },
      500,
    )
  }

  async createApplication({
    application,
    auth,
  }: Props): Promise<CurrentApplication> {
    const { id, answers, externalData } = application

    const municipalityCode =
      externalData.nationalRegistry.data.address?.municipalityCode

    // Keep this guard: SUBMITTED's onEntry re-runs this action every time the
    // state is re-entered (the missing files EDIT loop, and returning from
    // additionalDocuments). Without it each re-entry creates a new application.
    if (externalData.currentApplication.data?.currentApplicationId) {
      return {
        currentApplicationId:
          externalData.currentApplication.data.currentApplicationId,
      }
    }
    const children = answers.childrenSchoolInfo
      ? answers.childrenSchoolInfo.map((child) => {
          return {
            name: child.fullName,
            nationalId: child.nationalId,
            school: child.school,
            livesWithApplicant: child.livesWithApplicant,
            livesWithBothParents: child.livesWithBothParents,
          }
        })
      : []
    const childrenRvk = answers.childrenSchoolInfo
      ? answers.childrenSchoolInfo.map((child) => {
          return {
            name: child.fullName,
            kennitala: child.nationalId,
            school: child.school,
            livesWithApplicant: child.livesWithApplicant,
            livesWithBothParents: child.livesWithBothParents,
          }
        })
      : []

    const formatFiles = (files: ApplicationAnswerFile[], type: FileType) => {
      if (!files || files.length <= 0) {
        return []
      }
      return files.map((f) => {
        return {
          name: f.name ?? '',
          key: f.key ?? '',
          size: 0,
          type: type,
        }
      })
    }

    const formatFilesRvk = async (
      files: ApplicationAnswerFile[],
      type: FileType,
    ): Promise<CreateApplicationDocument[]> => {
      if (!files || files.length <= 0) {
        return []
      }
      return await Promise.all(
        files.map(async (f) => {
          return {
            presignedUrl:
              (await this.attachmentService.getAttachmentUrl(
                application,
                f.key,
                300,
              )) ?? '',
            type: type,
            fileName: f.name,
          }
        }),
      ).catch((error) => {
        this.logger.error('Error preparing application attachments', { error })
        throw new TemplateApiError(
          {
            title: messages.serviceErrors.createApplication.title,
            summary: messages.serviceErrors.createApplication.summary,
          },
          500,
        )
      })
    }

    const spouseTaxFiles = () => {
      if (
        externalData?.taxDataSpouse?.data?.municipalitiesPersonalTaxReturn
          ?.personalTaxReturn == null
      ) {
        return []
      }
      return [
        externalData?.taxDataSpouse?.data?.municipalitiesPersonalTaxReturn
          ?.personalTaxReturn,
      ]
    }

    const applicantTaxFiles = () => {
      if (
        externalData?.taxData?.data?.municipalitiesPersonalTaxReturn
          ?.personalTaxReturn == null
      ) {
        return []
      }
      return [
        externalData?.taxData?.data?.municipalitiesPersonalTaxReturn
          ?.personalTaxReturn,
      ]
    }

    const directTaxPayments = () => {
      if (externalData?.taxDataSpouse?.data) {
        externalData?.taxData?.data?.municipalitiesDirectTaxPayments?.directTaxPayments.concat(
          externalData?.taxDataSpouse?.data.municipalitiesDirectTaxPayments
            ?.directTaxPayments,
        )
      }
      return externalData?.taxData?.data?.municipalitiesDirectTaxPayments?.directTaxPayments.map(
        (d) => {
          d.userType = application.assignees.includes(auth.nationalId)
            ? UserType.SPOUSE
            : UserType.APPLICANT
          return d
        },
      )
    }

    let files: ApplicationAnswerFile[] = []
    let veitaFiles: CreateApplicationDocument[] = []

    const routing = getFinancialAidRouting(externalData)

    // The application system keeps answers from branches the applicant left,
    // so Veita is only sent values whose screens still apply.
    const hasIncome = answers.income === ApproveOptions.Yes
    const spouseHasIncome = answers.spouseIncome === ApproveOptions.Yes
    const isInUnregisteredCohabitation =
      answers.relationshipStatus?.unregisteredCohabitation ===
      ApproveOptions.Yes

    if (routing.backend === 'veita') {
      veitaFiles = (
        await formatFilesRvk(answers.rvkTaxReturnFiles, FileType.TAXRETURN)
      )
        .concat(
          await formatFilesRvk(
            hasIncome ? answers.rvkIncomeFiles : [],
            FileType.INCOME,
          ),
        )
        .concat(
          await formatFilesRvk(
            spouseHasIncome ? answers.rvkSpouseIncomeFiles : [],
            FileType.SPOUSEFILES,
          ),
        )
        .concat(
          await formatFilesRvk(
            answers.rvkSpouseTaxReturnFiles,
            FileType.SPOUSEFILES,
          ),
        )
        .concat(await formatFilesRvk(spouseTaxFiles(), FileType.SPOUSEFILES))
        .concat(await formatFilesRvk(applicantTaxFiles(), FileType.TAXRETURN))
        .concat(
          await formatFilesRvk(
            answers.rvkChildrenFiles,
            FileType.CHILDRENFILES,
          ),
        )
    } else {
      files = formatFiles(answers.taxReturnFiles, FileType.TAXRETURN)
        .concat(formatFiles(answers.incomeFiles, FileType.INCOME))
        .concat(formatFiles(answers.spouseIncomeFiles, FileType.SPOUSEFILES))
        .concat(formatFiles(answers.spouseTaxReturnFiles, FileType.SPOUSEFILES))
        .concat(formatFiles(spouseTaxFiles(), FileType.SPOUSEFILES))
        .concat(formatFiles(applicantTaxFiles(), FileType.TAXRETURN))
        .concat(formatFiles(answers.childrenFiles, FileType.CHILDRENFILES))
    }

    const newApplication = {
      name: externalData.nationalRegistry.data.fullName,
      nationalId: externalData.nationalRegistry.data.nationalId,
      phoneNumber: answers.contactInfo.phone,
      email: answers.contactInfo.email,
      homeCircumstances: answers.homeCircumstances.type,
      homeCircumstancesCustom: answers.homeCircumstances.custom,
      student: Boolean(answers.student.isStudent === ApproveOptions.Yes),
      studentCustom: answers.student.custom,
      hasIncome: Boolean(answers.income === ApproveOptions.Yes),
      usePersonalTaxCredit: Boolean(
        answers.personalTaxCredit === ApproveOptions.Yes,
      ),
      bankNumber: answers.bankInfo.bankNumber,
      ledger: answers.bankInfo.ledger,
      accountNumber: answers.bankInfo.accountNumber,
      employment: answers.employment.type,
      employmentCustom: answers.employment.custom,
      formComment: answers.formComment,
      state: ApplicationState.NEW,
      files: files,
      children: children,
      childrenComment: answers.childrenComment,
      spouseNationalId:
        externalData.nationalRegistrySpouse.data?.nationalId ||
        answers.relationshipStatus?.spouseNationalId,
      spouseEmail:
        answers.spouseContactInfo?.email ||
        answers.spouse?.email ||
        answers.relationshipStatus?.spouseEmail,
      spousePhoneNumber: answers.spouseContactInfo?.phone,
      spouseName:
        externalData.nationalRegistrySpouse.data?.name || answers.spouseName,
      spouseFormComment: answers.spouseFormComment,
      familyStatus: findFamilyStatus(answers, externalData),
      streetName: externalData.nationalRegistry.data.address?.streetAddress,
      postalCode: externalData.nationalRegistry.data.address?.postalCode,
      city: externalData.nationalRegistry.data.address?.locality,
      municipalityCode,
      directTaxPayments: directTaxPayments(),
      hasFetchedDirectTaxPayment:
        externalData?.taxData?.data?.municipalitiesDirectTaxPayments?.success,
      spouseHasFetchedDirectTaxPayment:
        externalData?.taxDataSpouse?.data?.municipalitiesDirectTaxPayments
          ?.success,
      applicationSystemId: id,
    }

    if (routing.backend === 'veita') {
      const rvkRequest: CreateIslandisApplicationRequest = {
        createApplicationRequest: {
          municipalityCode,
          name: externalData.nationalRegistry.data.fullName,
          nationalId: externalData.nationalRegistry.data.nationalId,
          nationality: externalData.nationalRegistry.data.citizenship?.code,
          phoneNumber: answers.contactInfo.phone,
          email: answers.contactInfo.email,
          homeCircumstances: answers.homeCircumstances.type,
          homeCircumstancesCustom:
            answers.homeCircumstances.type === HomeCircumstances.OTHER
              ? answers.homeCircumstances.custom || ''
              : '',
          student: Boolean(answers.student.isStudent === ApproveOptions.Yes),
          studentCustom:
            answers.student.isStudent === ApproveOptions.Yes
              ? answers.student.custom || ''
              : '',
          hasIncome,
          usePersonalTaxCredit: Boolean(
            answers.personalTaxCredit === ApproveOptions.Yes,
          ),
          bankNumber: answers.bankInfo.bankNumber,
          ledger: answers.bankInfo.ledger,
          accountNumber: answers.bankInfo.accountNumber,
          employment: answers.employment.type,
          employmentCustom:
            answers.employment.type === Employment.OTHER
              ? answers.employment.custom || ''
              : '',
          formComment: answers.formComment,
          files: veitaFiles, // attachments
          children: childrenRvk,
          childrenComment: answers.childrenComment,
          spouseNationalId:
            externalData.nationalRegistrySpouse.data?.nationalId ||
            (isInUnregisteredCohabitation
              ? answers.relationshipStatus?.spouseNationalId
              : undefined),
          spouseEmail:
            answers.spouseContactInfo?.email ||
            answers.spouse?.email ||
            (isInUnregisteredCohabitation
              ? answers.relationshipStatus?.spouseEmail
              : undefined),
          spousePhoneNumber: answers.spouseContactInfo?.phone,
          spouseName:
            externalData.nationalRegistrySpouse.data?.name ||
            answers.spouseName,
          spouseFormComment: answers.spouseFormComment,
          familyStatus: findFamilyStatus(answers, externalData),
          streetName: externalData.nationalRegistry.data.address?.streetAddress,
          postalCode: externalData.nationalRegistry.data.address?.postalCode,
          city: externalData.nationalRegistry.data.address?.locality,
          directTaxPayments: serializeVeitaDirectTaxPayments(externalData),
          applicationSystemId: id,
        },
        xTenantIdentifier: routing.veitaTenant,
        xUserPermissions: 'financialaid:write',
      }

      return await this.rvkApplicationsApiWithAuth(auth)
        .createIslandisApplication(rvkRequest)
        .then(() => {
          return { currentApplicationId: newApplication.applicationSystemId }
        })
        .catch((e) => {
          this.logger.error('Error creating application', { error: e })
          throw new TemplateApiError(
            {
              title: messages.serviceErrors.createApplication.title,
              summary: messages.serviceErrors.createApplication.summary,
            },
            500,
          )
        })
    } else {
      return await this.applicationApiWithAuth(auth)
        .applicationControllerCreate({
          createApplicationDto: newApplication as any,
        })
        .then((res) => {
          return { currentApplicationId: res.id }
        })
        .catch((e) => {
          this.logger.error('Error creating application', { error: e })
          throw new TemplateApiError(
            {
              title: messages.serviceErrors.createApplication.title,
              summary: messages.serviceErrors.createApplication.summary,
            },
            500,
          )
        })
    }
  }

  async currentApplication({
    application,
    auth,
  }: Props): Promise<CurrentApplication | null> {
    // Veita applications are never stored in the municipalities backend, so
    // Veita is asked instead. There is no application to show the applicant,
    // so an existing one blocks them here rather than moving them to
    // submitted like the municipalities flow does.
    const routing = getFinancialAidRouting(application.externalData)
    if (routing.backend === 'veita') {
      await this.assertNoVeitaApplicationInCurrentPeriod(
        application,
        auth,
        routing.veitaTenant,
      )
      return null
    }

    const currentApplicationId = await this.applicationApiWithAuth(auth)
      .applicationControllerGetCurrentApplication()
      .catch(this.handle404)
    return currentApplicationId
      ? {
          currentApplicationId: currentApplicationId,
        }
      : null
  }

  // Fails closed: if Veita cannot answer, the applicant is stopped with a
  // service error and can retry the provider.
  private async assertNoVeitaApplicationInCurrentPeriod(
    application: Props['application'],
    auth: Auth,
    veitaTenant: string,
  ): Promise<void> {
    const veitaError = new TemplateApiError(
      {
        title: messages.serviceErrors.veita.title,
        summary: messages.serviceErrors.veita.summary,
      },
      500,
    )

    const municipalityCode =
      application.externalData.nationalRegistry.data.address?.municipalityCode
    if (!municipalityCode) {
      this.logger.error(
        'Cannot check for an existing Veita application without a municipality code',
      )
      throw veitaError
    }

    const response = await this.rvkApplicationsApiWithAuth(auth)
      .hasExistingApplicationInCurrentPeriod({
        nationalId: auth.nationalId,
        municipalityCode,
        xTenantIdentifier: veitaTenant,
        xUserPermissions: 'financialaid:write',
      })
      .catch((error) => {
        this.logger.error('Error checking for an existing Veita application', {
          error,
        })
        throw veitaError
      })

    if (typeof response?.data !== 'boolean') {
      this.logger.error(
        'Veita returned no answer when checking for an existing application',
      )
      throw veitaError
    }

    if (response.data) {
      throw new TemplateApiError(
        {
          title: messages.serviceErrors.existingApplication.title,
          summary: messages.serviceErrors.existingApplication.summary,
        },
        400,
      )
    }
  }

  async municipality({ auth, application }: Props) {
    const storedMunicipality = application.externalData.municipality
    // A failed refetch would replace external data and erase the pinned route.
    if (storedMunicipality?.status === 'success') {
      return storedMunicipality.data ?? null
    }

    const municipalityCode =
      application.externalData.nationalRegistry.data.address?.municipalityCode

    if (municipalityCode == null) {
      return null
    }

    const veitaTenant = await this.getEnabledVeitaTenant(municipalityCode, auth)
    const routing: FinancialAidRouting = veitaTenant
      ? { backend: 'veita', veitaTenant }
      : { backend: 'municipalities' }
    this.logger.info('Financial aid backend selected', {
      backend: routing.backend,
      municipalityCode,
    })

    if (routing.backend === 'veita') {
      const municipality = await fetchVeitaMunicipalitySettings(
        this.rvkApplicationsApiWithAuth(auth),
        this.logger,
        { veitaTenant: routing.veitaTenant, municipalityCode },
      )
      return municipality ? { ...municipality, ...routing } : null
    }

    const municipality = await this.municipalityApiWithAuth(auth)
      .municipalityControllerGetById({ id: municipalityCode })
      .catch(this.handle404)
    return municipality ? { ...municipality, ...routing } : null
  }

  // The env var says which municipalities are on Veita; the feature flag says
  // who gets the Veita flow. Only called before the route is pinned, so the
  // flag never moves an application that already has a route. Defaults to the
  // municipalities backend if the flag cannot be read.
  private async getEnabledVeitaTenant(
    municipalityCode: string,
    auth: User,
  ): Promise<string | undefined> {
    const veitaTenant = getVeitaTenant(municipalityCode)
    if (!veitaTenant) {
      return undefined
    }

    const enabled = await this.featureFlagService
      .getValue(Features.financialAidVeitaEnabled, false, auth)
      .catch((error) => {
        this.logger.warn('Could not read the Veita feature flag', { error })
        return false
      })

    return enabled ? veitaTenant : undefined
  }

  async taxData({ auth, application }: Props): Promise<TaxData> {
    try {
      if (application.externalData.municipality?.status === 'failure') {
        throw new Error('Municipality settings could not be fetched')
      }

      const personalTaxReturn = (await this.personalTaxReturnApiWithAuth(
        auth,
      ).personalTaxReturnControllerMunicipalitiesPersonalTaxReturn({
        id: application.id,
      })) as TaxData['municipalitiesPersonalTaxReturn']
      const directTaxPayments = (await this.personalTaxReturnApiWithAuth(
        auth,
      ).personalTaxReturnControllerMunicipalitiesDirectTaxPayments()) as TaxData['municipalitiesDirectTaxPayments']

      if (
        getFinancialAidRouting(application.externalData).backend !== 'veita'
      ) {
        return {
          municipalitiesPersonalTaxReturn: personalTaxReturn,
          municipalitiesDirectTaxPayments: directTaxPayments,
        }
      }

      return {
        municipalitiesPersonalTaxReturn:
          await copyTaxReturnToApplicationAttachments({
            taxReturn: personalTaxReturn,
            filesApi: this.filesApiWithAuth(auth),
            attachmentService: this.attachmentService,
            application,
            nationalId: auth.nationalId,
            logger: this.logger,
          }),
        municipalitiesDirectTaxPayments: padPayerNationalIds(directTaxPayments),
      }
    } catch {
      throw new TemplateApiError(
        {
          title: messages.serviceErrors.tax.title,
          summary: messages.serviceErrors.tax.summary,
        },
        500,
      )
    }
  }

  async sendSpouseEmail({
    auth,
    application,
  }: Props): Promise<{ success: boolean }> {
    const { answers, externalData } = application
    try {
      return await this.applicationApiWithAuth(
        auth,
      ).applicationControllerSendSpouseEmail({
        spouseEmailDto: {
          name: externalData.nationalRegistry.data.fullName,
          email: answers.contactInfo.email,
          spouseName:
            externalData.nationalRegistrySpouse.data?.name ||
            answers.spouseName ||
            '',
          spouseEmail:
            answers.spouse?.email ||
            answers.relationshipStatus.spouseEmail ||
            '',
          municipalityCode:
            externalData.municipality.data?.municipalityId || '',
          created: application.created,
          applicationSystemId: application.id,
        },
      })
    } catch {
      return {
        success: false,
      }
    }
  }

  async submitAdditionalDocuments({
    application,
    auth,
  }: Props): Promise<SubmitAdditionalDocumentsResult> {
    const routing = getFinancialAidRouting(application.externalData)

    if (routing.backend !== 'veita') {
      // The state is only reachable on the Veita route; this guards against a
      // misrouted call rather than a user error.
      this.logger.error(
        'Additional documents submitted outside the Veita route',
      )
      throw new TemplateApiError(
        {
          title: messages.serviceErrors.submitAdditionalDocuments.title,
          summary: messages.serviceErrors.submitAdditionalDocuments.summary,
        },
        400,
      )
    }

    const request = await buildVeitaAdditionalDocumentsRequest(
      application,
      (key) => this.attachmentService.getAttachmentUrl(application, key, 300),
    ).catch((error) => {
      this.logger.error('Error preparing additional documents', { error })
      throw new TemplateApiError(
        {
          title: messages.serviceErrors.submitAdditionalDocuments.title,
          summary: messages.serviceErrors.submitAdditionalDocuments.summary,
        },
        error instanceof AdditionalDocumentsValidationError ? 400 : 500,
      )
    })

    // Veita downloads the files from the presigned urls before it responds,
    // so 300 seconds is enough. A throw keeps the applicant in the state.
    // TODO: Veita does not deduplicate a repeated call (the client retries
    // failed mutations); requestId is in answers.additionalDocumentsRequest
    // if they want to.
    await this.rvkApplicationsApiWithAuth(auth)
      .addRequestedDocuments({
        addRequestedDocumentsRequest: request,
        xTenantIdentifier: routing.veitaTenant,
        xUserPermissions: 'financialaid:write',
      })
      .catch((error: FetchError) => {
        this.logger.error('Error submitting additional documents to Veita', {
          error,
          fileCount: request.files?.length,
        })
        throw new TemplateApiError(
          {
            title: messages.serviceErrors.submitAdditionalDocuments.title,
            summary: messages.serviceErrors.submitAdditionalDocuments.summary,
          },
          error?.status === 400 ? 400 : 500,
        )
      })

    return {
      requestId: application.answers.additionalDocumentsRequest?.requestId,
      fileCount: request.files?.length ?? 0,
    }
  }
}
