import { Injectable } from '@nestjs/common'
import { User, withAuthContext } from '@island.is/auth-nest-tools'
import { data, dataOr404Null } from '@island.is/clients/middlewares'
import {
  addApplicationEqualityAttachment,
  getApplicationApiKeys,
  getApplicationPartnerClient,
  getApplicationPartnerClientApplications,
  getApplicationPartnerClientKeys,
  getApplicationPartnerDelegations,
  getApplicationPartnerProviders,
  grantApplicationPartnerDelegation,
  issueApplicationApiKey,
  issueApplicationPartnerClientKey,
  revokeApplicationApiKey,
  revokeApplicationPartnerClientKey,
  revokeApplicationPartnerDelegation,
  submitApplicationPartnerClientApplication,
  analyzeApplicationSalaryReport,
  createApplicationReportDraft,
  deleteApplicationEqualityAttachment,
  deleteApplicationReportDraft,
  editApplicationEqualityContent,
  editApplicationOutliers,
  getApplicationActiveEqualityReport,
  getApplicationBlankExcelTemplate,
  getApplicationEqualityAttachments,
  getApplicationEqualityContentPdf,
  getApplicationCompany,
  getApplicationDraftAnalysis,
  getApplicationDraftCriteriaTree,
  getApplicationEqualityReportTemplateDocx,
  getApplicationReport,
  getApplicationReportDraft,
  getApplicationReportImprovementPlanPdf,
  getApplicationReportOutliers,
  getApplicationReportPdf,
  getApplicationReports,
  importApplicationReportDraftWorkbook,
  getApplicationReportComments,
  getApplicationSalaryReportEligibility,
  getApplicationSubCriterionCatalog,
  importApplicationSalaryReportWorkbook,
  listApplicationDraftCriteria,
  listApplicationDraftEmployees,
  listApplicationDraftEmployeesWithSteps,
  listApplicationDraftOutlierGroups,
  listApplicationDraftRoles,
  listApplicationDraftRolesWithSteps,
  presignApplicationEqualityAttachment,
  presignApplicationEqualityPlan,
  presignApplicationImportUpload,
  submitApplicationReportComment,
  submitApplicationReportDraft,
  submitApplicationSalaryReport,
  syncApplicationReportDraft,
  updateApplicationReportDraft,
  withdrawApplicationReport,
} from '../../gen/fetch'
import type {
  ApiKeyDto,
  CompanyPartnerDelegationDto,
  CreateApiKeyDto,
  CreatePartnerClientKeyDto,
  GetApiKeysResponseDto,
  GetCompanyPartnerDelegationsResponseDto,
  GetPartnerClientKeysResponseDto,
  GetPartnerProvidersResponseDto,
  GrantPartnerDelegationDto,
  IssuedApiKeyDto,
  IssuedPartnerClientKeyDto,
  PartnerClientDto,
  PartnerClientKeyDto,
  ApplicationCompanyDto,
  ApplicationReportCommentDto,
  ApplicationReportDetailDto,
  CreateDraftReportDto,
  CreateReportResponseDto,
  DraftDetailDto,
  EditEqualityContentDto,
  EditOutliersDto,
  EqualityReportSummaryDto,
  GetApplicationReportsResponseDto,
  GetDraftCriteriaResponseDto,
  GetDraftCriteriaTreeResponseDto,
  GetDraftEmployeesResponseDto,
  GetDraftEmployeesWithStepsResponseDto,
  GetDraftOutlierGroupsResponseDto,
  GetDraftRolesResponseDto,
  GetDraftRolesWithStepsResponseDto,
  GetReportAttachmentsResponseDto,
  GetReportOutliersResponseDto,
  ImportKeyDto,
  GetSubCriterionCatalogResponseDto,
  ParsedReportDto,
  PresignUploadResponseDto,
  ReportAttachmentDto,
  ReportAttachmentExtensionEnum,
  SalaryAnalysisRequestDto,
  SalaryAnalysisResponseDto,
  SalaryReportEligibilityDto,
  SubmitApplicationReportCommentDto,
  SubmitDraftDto,
  SubmitSalaryReportDto,
  SyncDraftDto,
  UpdateDraftDto,
  CreatePartnerClientApplicationDto,
  GetPartnerClientApplicantApplicationsResponseDto,
  PartnerClientApplicationApplicantDto,
} from '../../gen/fetch'

@Injectable()
export class DirectorateOfEqualityClientService {
  private unwrap<TResponse extends { data: unknown }>(
    user: User,
    fn: () => Promise<TResponse>,
  ) {
    return data(withAuthContext(user, fn))
  }

  async getCompany(user: User): Promise<ApplicationCompanyDto> {
    return this.unwrap(user, () => getApplicationCompany())
  }

  async getReports(
    user: User,
  ): Promise<GetApplicationReportsResponseDto | null> {
    return dataOr404Null(withAuthContext(user, () => getApplicationReports()))
  }

  async getActiveEqualityReport(user: User): Promise<EqualityReportSummaryDto> {
    return this.unwrap(user, () => getApplicationActiveEqualityReport())
  }

  /**
   * Whether the company may file a salary report right now, and why not when
   * it may not.
   *
   * Subsumes getActiveEqualityReport as a *gate* — DMR checks the equality
   * obligation first and answers MISSING_EQUALITY_REPORT before it looks at the
   * renewal window — but not as a data source: the screens that show the
   * approved plan still need the report summary itself.
   */
  async getSalaryReportEligibility(
    user: User,
  ): Promise<SalaryReportEligibilityDto> {
    return this.unwrap(user, () => getApplicationSalaryReportEligibility())
  }

  async getEqualityReportTemplateDocx(user: User): Promise<Blob> {
    return this.unwrap(user, () => getApplicationEqualityReportTemplateDocx())
  }

  /**
   * The company's own uploaded jafnréttisáætlun PDF.
   *
   * Separate from `getReport` because the report detail deliberately omits
   * these bytes — they are megabytes of base64 and would otherwise ride along
   * on every read. 404 when the report's content is rich text rather than an
   * uploaded file.
   */
  async getEqualityContentPdf(
    user: User,
    providerId: string,
  ): Promise<Blob | File> {
    return this.unwrap(user, () =>
      getApplicationEqualityContentPdf({ path: { providerId } }),
    )
  }

  async getReport(
    user: User,
    providerId: string,
  ): Promise<ApplicationReportDetailDto> {
    return this.unwrap(user, () =>
      getApplicationReport({ path: { providerId } }),
    )
  }

  async getReportPdf(user: User, providerId: string): Promise<Blob | File> {
    return this.unwrap(user, () =>
      getApplicationReportPdf({ path: { providerId } }),
    )
  }

  async getReportImprovementPlanPdf(
    user: User,
    providerId: string,
  ): Promise<Blob | File> {
    return this.unwrap(user, () =>
      getApplicationReportImprovementPlanPdf({ path: { providerId } }),
    )
  }

  async getReportComments(
    user: User,
    providerId: string,
  ): Promise<ApplicationReportCommentDto[]> {
    return this.unwrap(user, () =>
      getApplicationReportComments({ path: { providerId } }),
    )
  }

  async editEqualityContent(
    user: User,
    providerId: string,
    body: EditEqualityContentDto,
  ): Promise<ApplicationReportDetailDto> {
    return this.unwrap(user, () =>
      editApplicationEqualityContent({ path: { providerId }, body }),
    )
  }

  // The plan PDF, uploaded like a fylgiskjal: the browser PUTs to the URL and
  // the key goes back as `equalityReportPdfKey` on updateDraft or
  // editEqualityContent. Single use; DMR deletes the object once stored.
  async presignEqualityPlan(
    user: User,
    providerId: string,
  ): Promise<PresignUploadResponseDto> {
    return this.unwrap(user, () =>
      presignApplicationEqualityPlan({ path: { providerId } }),
    )
  }

  async getBlankExcelTemplate(user: User): Promise<Blob | File> {
    return this.unwrap(user, () => getApplicationBlankExcelTemplate())
  }

  async presignImportUpload(user: User): Promise<PresignUploadResponseDto> {
    return this.unwrap(user, () => presignApplicationImportUpload())
  }

  // Fylgiskjöl on an EQUALITY report. The bytes never pass through here:
  // presign hands back an S3 URL the browser PUTs to, and add registers the
  // staged key. DMR allows changes only while the report is DRAFT or IN_REVIEW.
  async presignEqualityAttachment(
    user: User,
    providerId: string,
    extension: ReportAttachmentExtensionEnum,
  ): Promise<PresignUploadResponseDto> {
    return this.unwrap(user, () =>
      presignApplicationEqualityAttachment({
        path: { providerId },
        body: { extension },
      }),
    )
  }

  async addEqualityAttachment(
    user: User,
    providerId: string,
    body: { key: string; filename: string },
  ): Promise<ReportAttachmentDto> {
    return this.unwrap(user, () =>
      addApplicationEqualityAttachment({ path: { providerId }, body }),
    )
  }

  async getEqualityAttachments(
    user: User,
    providerId: string,
  ): Promise<GetReportAttachmentsResponseDto> {
    return this.unwrap(user, () =>
      getApplicationEqualityAttachments({ path: { providerId } }),
    )
  }

  async deleteEqualityAttachment(
    user: User,
    providerId: string,
    attachmentId: string,
  ): Promise<void> {
    return this.unwrap(user, () =>
      deleteApplicationEqualityAttachment({
        path: { providerId, attachmentId },
      }),
    )
  }

  async importSalaryReportWorkbook(
    user: User,
    key: string,
  ): Promise<ParsedReportDto> {
    return this.unwrap(user, () =>
      importApplicationSalaryReportWorkbook({ body: { key } }),
    )
  }

  async analyzeSalaryReport(
    user: User,
    body: SalaryAnalysisRequestDto,
  ): Promise<SalaryAnalysisResponseDto> {
    return this.unwrap(user, () => analyzeApplicationSalaryReport({ body }))
  }

  async submitSalaryReport(
    user: User,
    body: SubmitSalaryReportDto,
  ): Promise<CreateReportResponseDto> {
    return this.unwrap(user, () => submitApplicationSalaryReport({ body }))
  }

  async getReportOutliers(
    user: User,
    providerId: string,
    page?: number,
    pageSize?: number,
  ): Promise<GetReportOutliersResponseDto> {
    return this.unwrap(user, () =>
      getApplicationReportOutliers({
        path: { providerId },
        query: { page, pageSize },
      }),
    )
  }

  async editOutliers(
    user: User,
    providerId: string,
    body: EditOutliersDto,
  ): Promise<ApplicationReportDetailDto> {
    return this.unwrap(user, () =>
      editApplicationOutliers({ path: { providerId }, body }),
    )
  }

  async getSubCriterionCatalog(
    user: User,
  ): Promise<GetSubCriterionCatalogResponseDto> {
    return this.unwrap(user, () => getApplicationSubCriterionCatalog())
  }

  async submitReportComment(
    user: User,
    providerId: string,
    body: SubmitApplicationReportCommentDto,
  ): Promise<ApplicationReportCommentDto> {
    return this.unwrap(user, () =>
      submitApplicationReportComment({ path: { providerId }, body }),
    )
  }

  async createDraft(
    user: User,
    body: CreateDraftReportDto,
  ): Promise<CreateReportResponseDto> {
    return this.unwrap(user, () => createApplicationReportDraft({ body }))
  }

  async getDraft(user: User, providerId: string): Promise<DraftDetailDto> {
    return this.unwrap(user, () =>
      getApplicationReportDraft({ path: { providerId } }),
    )
  }

  async updateDraft(
    user: User,
    providerId: string,
    body: UpdateDraftDto,
  ): Promise<DraftDetailDto> {
    return this.unwrap(user, () =>
      updateApplicationReportDraft({ path: { providerId }, body }),
    )
  }

  async deleteDraft(user: User, providerId: string): Promise<void> {
    return this.unwrap(user, () =>
      deleteApplicationReportDraft({ path: { providerId } }),
    )
  }

  // Withdraws the submitted report tied to an island.is application the
  // applicant deleted. Idempotent on WITHDRAWN; 400 once the report is decided
  // (APPROVED/DENIED/SUPERSEDED), 404 when there is no report for providerId.
  async withdrawReport(user: User, providerId: string): Promise<void> {
    return this.unwrap(user, () =>
      withdrawApplicationReport({ path: { providerId } }),
    )
  }

  async submitDraft(
    user: User,
    providerId: string,
    body: SubmitDraftDto,
  ): Promise<CreateReportResponseDto> {
    return this.unwrap(user, () =>
      submitApplicationReportDraft({ path: { providerId }, body }),
    )
  }

  async importDraftWorkbook(
    user: User,
    providerId: string,
    body: ImportKeyDto,
  ): Promise<DraftDetailDto> {
    return this.unwrap(user, () =>
      importApplicationReportDraftWorkbook({ path: { providerId }, body }),
    )
  }

  async syncDraft(
    user: User,
    providerId: string,
    body: SyncDraftDto,
  ): Promise<void> {
    return this.unwrap(user, () =>
      syncApplicationReportDraft({ path: { providerId }, body }),
    )
  }

  async getDraftAnalysis(
    user: User,
    providerId: string,
  ): Promise<SalaryAnalysisResponseDto> {
    return this.unwrap(user, () =>
      getApplicationDraftAnalysis({ path: { providerId } }),
    )
  }

  async listDraftRoles(
    user: User,
    providerId: string,
  ): Promise<GetDraftRolesResponseDto> {
    return this.unwrap(user, () =>
      listApplicationDraftRoles({ path: { providerId } }),
    )
  }

  async listDraftEmployees(
    user: User,
    providerId: string,
    page?: number,
    pageSize?: number,
  ): Promise<GetDraftEmployeesResponseDto> {
    return this.unwrap(user, () =>
      listApplicationDraftEmployees({
        path: { providerId },
        query: { page, pageSize },
      }),
    )
  }

  async listDraftCriteria(
    user: User,
    providerId: string,
  ): Promise<GetDraftCriteriaResponseDto> {
    return this.unwrap(user, () =>
      listApplicationDraftCriteria({ path: { providerId } }),
    )
  }

  async listDraftRolesWithSteps(
    user: User,
    providerId: string,
  ): Promise<GetDraftRolesWithStepsResponseDto> {
    return this.unwrap(user, () =>
      listApplicationDraftRolesWithSteps({ path: { providerId } }),
    )
  }

  async listDraftEmployeesWithSteps(
    user: User,
    providerId: string,
    page?: number,
    pageSize?: number,
  ): Promise<GetDraftEmployeesWithStepsResponseDto> {
    return this.unwrap(user, () =>
      listApplicationDraftEmployeesWithSteps({
        path: { providerId },
        query: { page, pageSize },
      }),
    )
  }

  async getDraftCriteriaTree(
    user: User,
    providerId: string,
  ): Promise<GetDraftCriteriaTreeResponseDto> {
    return this.unwrap(user, () =>
      getApplicationDraftCriteriaTree({ path: { providerId } }),
    )
  }

  async listDraftOutlierGroups(
    user: User,
    providerId: string,
  ): Promise<GetDraftOutlierGroupsResponseDto> {
    return this.unwrap(user, () =>
      listApplicationDraftOutlierGroups({ path: { providerId } }),
    )
  }

  async getPartnerClient(user: User): Promise<PartnerClientDto> {
    return this.unwrap(user, () => getApplicationPartnerClient())
  }

  async getApiKeys(user: User): Promise<GetApiKeysResponseDto> {
    return this.unwrap(user, () => getApplicationApiKeys())
  }

  async issueApiKey(
    user: User,
    body: CreateApiKeyDto,
  ): Promise<IssuedApiKeyDto> {
    return this.unwrap(user, () => issueApplicationApiKey({ body }))
  }

  async revokeApiKey(user: User, id: string): Promise<ApiKeyDto> {
    return this.unwrap(user, () => revokeApplicationApiKey({ path: { id } }))
  }

  async getPartnerClientKeys(
    user: User,
  ): Promise<GetPartnerClientKeysResponseDto> {
    return this.unwrap(user, () => getApplicationPartnerClientKeys())
  }

  async issuePartnerClientKey(
    user: User,
    body: CreatePartnerClientKeyDto,
  ): Promise<IssuedPartnerClientKeyDto> {
    return this.unwrap(user, () => issueApplicationPartnerClientKey({ body }))
  }

  async revokePartnerClientKey(
    user: User,
    id: string,
  ): Promise<PartnerClientKeyDto> {
    return this.unwrap(user, () =>
      revokeApplicationPartnerClientKey({ path: { id } }),
    )
  }

  async getPartnerProviders(
    user: User,
  ): Promise<GetPartnerProvidersResponseDto> {
    return this.unwrap(user, () => getApplicationPartnerProviders())
  }

  async getPartnerDelegations(
    user: User,
  ): Promise<GetCompanyPartnerDelegationsResponseDto> {
    return this.unwrap(user, () => getApplicationPartnerDelegations())
  }

  async grantPartnerDelegation(
    user: User,
    body: GrantPartnerDelegationDto,
  ): Promise<CompanyPartnerDelegationDto> {
    return this.unwrap(user, () => grantApplicationPartnerDelegation({ body }))
  }

  async revokePartnerDelegation(
    user: User,
    id: string,
  ): Promise<CompanyPartnerDelegationDto> {
    return this.unwrap(user, () =>
      revokeApplicationPartnerDelegation({ path: { id } }),
    )
  }

  // The signed-in organisation applies to become a partner client
  // (þjónustuaðili). DMR takes the organisation and submitter from the token;
  // the body carries the payroll system name and an optional contact email.
  async submitPartnerClientApplication(
    user: User,
    body: CreatePartnerClientApplicationDto,
  ): Promise<PartnerClientApplicationApplicantDto> {
    return this.unwrap(user, () =>
      submitApplicationPartnerClientApplication({ body }),
    )
  }

  async getPartnerClientApplications(
    user: User,
  ): Promise<GetPartnerClientApplicantApplicationsResponseDto> {
    return this.unwrap(user, () => getApplicationPartnerClientApplications())
  }
}
