import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common'
import type { ConfigType } from '@nestjs/config'
import kennitala from 'kennitala'

import type { User } from '@island.is/auth-nest-tools'
import { ApiScope } from '@island.is/auth/scopes'
import {
  CreateApiKeyDto,
  DirectorateOfEqualityClientService,
  ReportEmployeeOutlierDto,
  ReportTypeEnum,
} from '@island.is/clients/directorate-of-equality'
import { FetchError, handle404 } from '@island.is/clients/middlewares'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { DownloadServiceConfig } from '@island.is/nest/config'

import { ApplyServiceProviderInput } from './dto/applyServiceProvider.input'
import { DetailInput } from './dto/detail.input'
import { GrantServiceProviderInput } from './dto/grantServiceProvider.input'
import { IssueApiKeyInput } from './dto/issueApiKey.input'
import { RevokeApiKeyInput } from './dto/revokeApiKey.input'
import { RevokeServiceProviderInput } from './dto/revokeServiceProvider.input'
import { SubmissionsInput } from './dto/submissions.input'
import {
  mapApiKey,
  mapAvailableServiceProviders,
  mapCompany,
  mapEqualityPlan,
  mapImprovementPlan,
  mapReport,
  mapServiceProvider,
  mapServiceProviderApplication,
  mapSubmission,
} from './mapper'
import { ApiKeys } from './models/apiKeys.model'
import { ApplyServiceProviderResult } from './models/applyServiceProviderResult.model'
import { AvailableServiceProviders } from './models/availableServiceProviders.model'
import { Company } from './models/company.model'
import {
  DirectorateOfEqualityApiKeyType,
  DirectorateOfEqualitySubmissionType,
} from './models/enums'
import { EqualityPlan } from './models/equalityPlan.model'
import { ImprovementAction } from './models/improvementAction.model'
import { IssuedApiKey } from './models/issuedApiKey.model'
import { MutationResult } from './models/mutationResult.model'
import { ReportWithContext } from './models/report.model'
import { ServiceProviderApplicationSummary } from './models/serviceProviderApplicationSummary.model'
import { ServiceProviders } from './models/serviceProviders.model'
import { Submission } from './models/submission.model'
import { Submissions } from './models/submissions.model'

// DMR's refusals of an application that the applicant can act on: not a
// company (400), already a provider or already pending (409), and the company
// registry being unreachable (502). Each carries an Icelandic
// `translatedMessage`.
const APPLICATION_REFUSAL_STATUSES = new Set([400, 409, 502])

const translatedMessageOf = (body: unknown): string | null => {
  const message = (body as { translatedMessage?: unknown } | null)
    ?.translatedMessage
  return typeof message === 'string' && message.trim() ? message : null
}

const OUTLIERS_PAGE_SIZE = 100
const MAX_OUTLIER_PAGES = 50

const isSubmission = (submission?: Submission): submission is Submission =>
  !!submission

const SUBMISSION_SCOPES: Record<DirectorateOfEqualitySubmissionType, ApiScope> =
  {
    [DirectorateOfEqualitySubmissionType.EQUALITY_PLAN]:
      ApiScope.directorateOfEquality,
    [DirectorateOfEqualitySubmissionType.SALARY_REPORT]:
      ApiScope.directorateOfEqualitySalary,
  }

const COMPANY_KEY_SCOPES: NonNullable<CreateApiKeyDto['scopes']> = [
  'salary:submit',
  'equality:submit',
  'report:read',
  'scoring:write',
]

@Injectable()
export class DirectorateOfEqualityService {
  constructor(
    private readonly directorateOfEqualityClientService: DirectorateOfEqualityClientService,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    @Inject(DownloadServiceConfig.KEY)
    private readonly downloadServiceConfig: ConfigType<
      typeof DownloadServiceConfig
    >,
  ) {}

  private assertCompany(user: User) {
    if (!kennitala.isCompany(user.nationalId)) {
      throw new ForbiddenException()
    }
  }

  private assertSubmissionScope(
    user: User,
    type: DirectorateOfEqualitySubmissionType,
  ) {
    if (!user.scope.includes(SUBMISSION_SCOPES[type])) {
      throw new ForbiddenException()
    }
  }

  private getReportDetail(user: User, id: string) {
    return this.directorateOfEqualityClientService
      .getReport(user, id)
      .catch(handle404)
  }

  async getSubmissions(
    user: User,
    input: SubmissionsInput,
  ): Promise<Submissions> {
    this.assertCompany(user)
    this.assertSubmissionScope(user, input.type)
    const response = await this.directorateOfEqualityClientService.getReports(
      user,
    )
    return {
      items: (response?.reports ?? [])
        .map(mapSubmission)
        .filter(isSubmission)
        .filter((submission) => submission.type === input.type),
    }
  }

  async getEqualityPlan(
    user: User,
    input: DetailInput,
  ): Promise<EqualityPlan | null> {
    this.assertCompany(user)
    this.assertSubmissionScope(
      user,
      DirectorateOfEqualitySubmissionType.EQUALITY_PLAN,
    )
    const report = await this.getReportDetail(user, input.id)
    return report?.type === ReportTypeEnum.EQUALITY
      ? mapEqualityPlan(input.id, report, this.downloadServiceConfig.baseUrl)
      : null
  }

  async getReport(
    user: User,
    input: DetailInput,
  ): Promise<ReportWithContext | null> {
    this.assertCompany(user)
    this.assertSubmissionScope(
      user,
      DirectorateOfEqualitySubmissionType.SALARY_REPORT,
    )
    const report = await this.getReportDetail(user, input.id)
    return report?.type === ReportTypeEnum.SALARY
      ? mapReport(input.id, report, this.downloadServiceConfig.baseUrl)
      : null
  }

  async getImprovementPlan(
    user: User,
    providerId: string,
  ): Promise<ImprovementAction[]> {
    const outliers: ReportEmployeeOutlierDto[] = []
    let page = 1
    let hasNextPage = true
    while (hasNextPage && page <= MAX_OUTLIER_PAGES) {
      const response =
        await this.directorateOfEqualityClientService.getReportOutliers(
          user,
          providerId,
          page,
          OUTLIERS_PAGE_SIZE,
        )
      outliers.push(...response.outliers)
      hasNextPage = response.paging.hasNextPage
      page += 1
    }
    if (hasNextPage) {
      this.logger.warn('Stopped paging report outliers at the page limit', {
        reportId: providerId,
        maxPages: MAX_OUTLIER_PAGES,
      })
    }
    return mapImprovementPlan(outliers)
  }

  async getCompany(user: User): Promise<Company | null> {
    this.assertCompany(user)
    const company = await this.directorateOfEqualityClientService
      .getCompany(user)
      .catch(handle404)
    if (!company) {
      return null
    }
    const partnerClient = company.isServiceProvider
      ? await this.directorateOfEqualityClientService.getPartnerClient(user)
      : undefined
    return mapCompany(company, partnerClient?.createdAt ?? undefined)
  }

  async getApiKeys(user: User): Promise<ApiKeys | null> {
    this.assertCompany(user)
    const [companyKeys, company] = await Promise.all([
      this.directorateOfEqualityClientService.getApiKeys(user).catch(handle404),
      this.directorateOfEqualityClientService.getCompany(user).catch(handle404),
    ])
    if (!companyKeys || !company) {
      return null
    }
    const { apiKeys } = companyKeys
    const providerKeys = company.isServiceProvider
      ? (
          await this.directorateOfEqualityClientService.getPartnerClientKeys(
            user,
          )
        ).keys
      : []
    return {
      items: [
        ...apiKeys.map((apiKey) =>
          mapApiKey(apiKey, DirectorateOfEqualityApiKeyType.COMPANY),
        ),
        ...providerKeys.map((apiKey) =>
          mapApiKey(apiKey, DirectorateOfEqualityApiKeyType.SERVICE_PROVIDER),
        ),
      ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    }
  }

  async issueApiKey(
    user: User,
    input: IssueApiKeyInput,
  ): Promise<IssuedApiKey> {
    this.assertCompany(user)
    const body = {
      label: input.label ?? null,
      expiresAt: input.expiresAt ?? null,
    }
    const issued =
      input.type === DirectorateOfEqualityApiKeyType.SERVICE_PROVIDER
        ? await this.directorateOfEqualityClientService.issuePartnerClientKey(
            user,
            body,
          )
        : await this.directorateOfEqualityClientService.issueApiKey(user, {
            ...body,
            scopes: COMPANY_KEY_SCOPES,
          })
    return { id: issued.id, key: issued.key }
  }

  async revokeApiKey(
    user: User,
    input: RevokeApiKeyInput,
  ): Promise<MutationResult> {
    this.assertCompany(user)
    if (input.type === DirectorateOfEqualityApiKeyType.SERVICE_PROVIDER) {
      await this.directorateOfEqualityClientService.revokePartnerClientKey(
        user,
        input.id,
      )
    } else {
      await this.directorateOfEqualityClientService.revokeApiKey(user, input.id)
    }
    return { success: true }
  }

  async getServiceProviders(user: User): Promise<ServiceProviders | null> {
    this.assertCompany(user)
    const response = await this.directorateOfEqualityClientService
      .getPartnerDelegations(user)
      .catch(handle404)
    if (!response) {
      return null
    }
    return { items: response.delegations.map(mapServiceProvider) }
  }

  async getAvailableServiceProviders(
    user: User,
  ): Promise<AvailableServiceProviders | null> {
    this.assertCompany(user)
    const [providersResponse, delegationsResponse] = await Promise.all([
      this.directorateOfEqualityClientService
        .getPartnerProviders(user)
        .catch(handle404),
      this.directorateOfEqualityClientService
        .getPartnerDelegations(user)
        .catch(handle404),
    ])
    if (!providersResponse || !delegationsResponse) {
      return null
    }
    return {
      items: mapAvailableServiceProviders(
        providersResponse.providers,
        delegationsResponse.delegations,
      ),
    }
  }

  async grantServiceProvider(
    user: User,
    input: GrantServiceProviderInput,
  ): Promise<MutationResult> {
    this.assertCompany(user)
    try {
      await this.directorateOfEqualityClientService.grantPartnerDelegation(
        user,
        { partnerClientId: input.id },
      )
    } catch (error) {
      if (!(error instanceof FetchError && error.status === 409)) {
        throw error
      }
    }
    return { success: true }
  }

  async revokeServiceProvider(
    user: User,
    input: RevokeServiceProviderInput,
  ): Promise<MutationResult> {
    this.assertCompany(user)
    await this.directorateOfEqualityClientService.revokePartnerDelegation(
      user,
      input.id,
    )
    return { success: true }
  }

  // Neither DMR route needs the company in the employer register, so a
  // payroll vendor that is not an employer itself still gets an answer.
  // Provider status comes from the live provider record (404 when there is
  // none, or it was revoked), not from the newest application. The
  // applications route never answers 404, so one is an error, not "none".
  async getServiceProviderApplicationSummary(
    user: User,
  ): Promise<ServiceProviderApplicationSummary> {
    this.assertCompany(user)
    const [applications, partnerClient] = await Promise.all([
      this.directorateOfEqualityClientService.getPartnerClientApplications(
        user,
      ),
      this.directorateOfEqualityClientService
        .getPartnerClient(user)
        .catch(handle404),
    ])
    // DMR lists newest first.
    const [latest] = applications.applications
    return {
      isServiceProvider: !!partnerClient,
      latestApplication: latest ? mapServiceProviderApplication(latest) : null,
    }
  }

  async applyServiceProvider(
    user: User,
    input: ApplyServiceProviderInput,
  ): Promise<ApplyServiceProviderResult> {
    this.assertCompany(user)
    const payrollSystemName = input.payrollSystemName.trim()
    if (!payrollSystemName) {
      throw new BadRequestException('Payroll system name is required')
    }
    // A blank address is left out, so the request is the same as one
    // without an email.
    const contactEmail = input.contactEmail?.trim()
    try {
      await this.directorateOfEqualityClientService.submitPartnerClientApplication(
        user,
        { payrollSystemName, ...(contactEmail ? { contactEmail } : {}) },
      )
    } catch (error) {
      if (
        error instanceof FetchError &&
        APPLICATION_REFUSAL_STATUSES.has(error.status)
      ) {
        return { success: false, errorMessage: translatedMessageOf(error.body) }
      }
      throw error
    }
    return { success: true, errorMessage: null }
  }
}
