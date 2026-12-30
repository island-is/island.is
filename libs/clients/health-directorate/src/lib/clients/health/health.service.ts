import { Inject, Injectable } from '@nestjs/common'

import { Auth, withAuthContext } from '@island.is/auth-nest-tools'
import { data, dataOr404Null, FetchError } from '@island.is/clients/middlewares'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import {
  CancelAppointmentConflictReason,
  DispensationHistoryDto,
  DispensationHistoryItemDto,
  OrganDonorDto,
  OrganDto,
  PrescribedItemDto,
  ProductDocumentDto,
  ReferralDto,
  UpdateOrganDonorDto,
  WaitingListEntryDto,
  donationExceptionControllerGetOrgansV1,
  meAppointmentControllerCancelAppointmentV1,
  meAppointmentControllerGetPatientAppointmentsV1,
  meAppointmentControllerGetPatientAppointmentsV2V2,
  meAppointmentControllerGetPatientAppointmentByIdV1,
  meCertificateControllerCreateCertificateRequestV1,
  meCertificateControllerCreatePaymentIntentV1,
  meCertificateControllerGetCertificateV1,
  meConversationControllerArchiveConversationV1,
  meConversationControllerCreateConversationV1,
  meConversationControllerGetConversationByIdV1,
  meConversationControllerGetConversationsV1,
  meConversationControllerGetConversationsV2V2,
  meConversationControllerGetMessageAttachmentV1,
  meConversationControllerMarkConversationAsReadV1,
  meConversationControllerReplyToConversationV1,
  meConversationControllerStarConversationV1,
  meConversationControllerUnarchiveConversationV1,
  meConversationControllerUnstarConversationV1,
  meMessagingRecipientControllerGetMessagingRecipientsV1,
  meDonorStatusControllerGetOrganDonorStatusV1,
  meDonorStatusControllerUpdateOrganDonorStatusV1,
  mePregnancyControllerGetActivePregnancyV1,
  mePregnancyControllerGetPregnancyCommunicationDetailV1,
  mePregnancyControllerGetPregnancyCommunicationsV1,
  mePregnancyControllerGetPregnancyDocumentsV1,
  mePregnancyControllerGetPregnancyMeasurementsV1,
  mePregnancyControllerHasActivePregnancyV1,
  mePatientConcentEuControllerCreateEuPatientConsentForPatientV1,
  mePatientConcentEuControllerDeactivateEuPatientConsentForPatientV1,
  mePatientConcentEuControllerGetCountriesV1,
  mePatientConcentEuControllerGetEuPatientConsentForPatientV1,
  mePrescriptionCommissionControllerCreateOrUpdatePrescriptionCommissionV1,
  mePrescriptionCommissionControllerGetPrescriptionCommissionsV1,
  mePrescriptionControllerGetPrescribedItemDocumentsV1,
  mePrescriptionControllerGetPrescriptionsV1,
  mePrescriptionControllerGetRenewalTargetsV1,
  mePrescriptionControllerGetRenewalTargetOptionsV2,
  mePrescriptionControllerRenewPrescriptionV1,
  mePrescriptionDispensationControllerGetDispensationsForAtcCodeV1,
  mePrescriptionDispensationControllerGetGroupedDispensationsV1,
  meReferralControllerGetReferralsV1,
  meTreatmentControllerGetTreatmentDocumentsV1,
  meTreatmentControllerGetTreatmentQuestionnairesV1,
  meTreatmentControllerGetTreatmentV1,
  meTreatmentControllerGetTreatmentsV1,
  meWaitingListControllerGetWaitingListEntriesV1,
  questionnaireControllerGetAllQuestionnairesV1,
  questionnaireControllerGetQuestionnaireDetailV1,
  questionnaireControllerGetQuestionnaireSubmissionV1,
  questionnaireControllerSubmitQuestionnaireV1,
} from './gen/fetch'

import {
  ActivePregnancyDto,
  AppointmentBaseDto,
  AppointmentDetailDto,
  CertificateDto,
  CertificateRequestDto,
  CommunicationDto,
  ConsentCountryDto,
  ConversationBaseDto,
  ConversationDetailDto,
  ConversationStatusFilter,
  CreateCertificatePaymentIntentDto,
  CreateCertificateRequestDto,
  CreateConversationRequestDto,
  CreateEuPatientConsentDto,
  CreateOrUpdatePrescriptionCommissionDto,
  CreateReplyRequestDto,
  EuPatientConsentResponseDto,
  ExaminationCommunicationDetailDto,
  ExaminationMeasurementDto,
  Locale,
  MeAppointmentControllerGetPatientAppointmentsV2V2Data,
  MeConversationControllerGetConversationsV2V2Data,
  MessagingRecipientDto,
  PaginatedAppointmentsDto,
  PaginatedConversationsDto,
  PaymentIntentDto,
  PaymentRequiredProblemResponse,
  PhoneCallCommunicationDetailDto,
  PregnancyDocumentDto,
  PrescriptionCommissionDto,
  QuestionnaireBaseDto,
  QuestionnaireDetailDto,
  QuestionnaireSubmissionDetailDto,
  RenewPrescriptionRequestDto,
  RenewalTargetDto,
  RenewalTargetsResponseDto,
  SubmitQuestionnaireDto,
  SubmitQuestionnaireResponseDto,
  TreatmentBaseDto,
  TreatmentDetailDto,
  TreatmentDocumentDto,
  UserVisibleAppointmentStatuses,
} from './gen/fetch/types.gen'

import { CancelAppointmentResult } from './dtos/cancelAppointmentResult.dto'
import { CreateCertificateRequestBody } from './dtos/createCertificateRequestBody.dto'

export type AttachmentDownloadResult =
  | { status: 200; data: ArrayBuffer; contentType: string }
  | { status: 402; resourceType: string; resourceId?: string }

export type PregnancyCommunicationDetailDto =
  | ({ kind: 'EXAMINATION' } & ExaminationCommunicationDetailDto)
  | ({ kind: 'PHONE_CALL' } & PhoneCallCommunicationDetailDto)

@Injectable()
export class HealthDirectorateHealthService {
  constructor(@Inject(LOGGER_PROVIDER) private readonly logger: Logger) {
    this.logger = logger.child({ context: 'HealthDirectorateHealthService' })
  }

  private mapLocale(locale: string): Locale {
    return locale === 'is' ? Locale.IS : Locale.EN
  }

  /* Dispensations */
  public async getDispensations(
    auth: Auth,
    atcCode: string,
    locale: string,
  ): Promise<Array<DispensationHistoryItemDto> | null> {
    const dispensations = await withAuthContext(auth, () =>
      data(
        mePrescriptionDispensationControllerGetDispensationsForAtcCodeV1({
          path: {
            atcCode,
          },
          query: {
            locale: this.mapLocale(locale),
          },
        }),
      ),
    )

    if (!dispensations) {
      return null
    }

    return dispensations
  }

  public async getGroupedDispensations(
    auth: Auth,
    locale: string,
  ): Promise<Array<DispensationHistoryDto> | null> {
    const dispensations = await withAuthContext(auth, () =>
      data(
        mePrescriptionDispensationControllerGetGroupedDispensationsV1({
          query: {
            locale: this.mapLocale(locale),
          },
        }),
      ),
    )

    if (!dispensations) {
      return null
    }

    return dispensations
  }

  /* Lyfseðlar */
  public async getPrescriptions(
    auth: Auth,
    locale: string,
  ): Promise<Array<PrescribedItemDto> | null> {
    const prescriptions = await withAuthContext(auth, () =>
      data(
        mePrescriptionControllerGetPrescriptionsV1({
          query: {
            locale: this.mapLocale(locale),
          },
        }),
      ),
    )

    if (!prescriptions) {
      return null
    }

    return prescriptions
  }

  /* Endurnýjun lyfseðils */
  public async postRenewalPrescription(
    auth: Auth,
    id: string,
    body?: RenewPrescriptionRequestDto,
  ) {
    return await withAuthContext(auth, () =>
      data(
        mePrescriptionControllerRenewPrescriptionV1({
          path: { id },
          body: body ?? {},
        }),
      ),
    )
  }

  /* Endurnýjunarviðtakendur lyfseðils */
  public async getRenewalTargets(
    auth: Auth,
    id: string,
  ): Promise<Array<RenewalTargetDto> | null> {
    const targets = await withAuthContext(auth, () =>
      data(
        mePrescriptionControllerGetRenewalTargetsV1({
          path: { id },
        }),
      ),
    )

    return targets ?? null
  }

  /* v2 skilar ástæðu þegar listinn er tómur. Annað svar en 200 skilar null. */
  public async getRenewalTargetsV2(
    auth: Auth,
    id: string,
  ): Promise<RenewalTargetsResponseDto | null> {
    try {
      const result = await withAuthContext(auth, () =>
        mePrescriptionControllerGetRenewalTargetOptionsV2({
          path: { id },
        }),
      )
      const body = result.data
      if (
        result.response.status !== 200 ||
        !body ||
        !Array.isArray(body.targets)
      ) {
        return null
      }
      return body
    } catch {
      return null
    }
  }

  /* Fylgiseðill */
  public async getPrescriptionDocuments(
    auth: Auth,
    productId: string,
  ): Promise<ProductDocumentDto[] | null> {
    const pdf = await withAuthContext(auth, () =>
      data(
        mePrescriptionControllerGetPrescribedItemDocumentsV1({
          path: {
            productId,
          },
        }),
      ),
    )

    if (!pdf) {
      return null
    }

    return pdf
  }

  /* Tilvísanir */
  public async getReferrals(
    auth: Auth,
    locale: string,
  ): Promise<Array<ReferralDto> | null> {
    const referrals = await withAuthContext(auth, () =>
      data(
        meReferralControllerGetReferralsV1({
          query: {
            locale: this.mapLocale(locale),
          },
        }),
      ),
    )

    if (!referrals) {
      return null
    }

    return referrals
  }

  /* Biðlistar */
  public async getWaitlists(
    auth: Auth,
    locale: string,
  ): Promise<Array<WaitingListEntryDto> | null> {
    const waitlists = await withAuthContext(auth, () =>
      data(
        meWaitingListControllerGetWaitingListEntriesV1({
          query: {
            locale: this.mapLocale(locale),
          },
        }),
      ),
    )

    if (!waitlists) {
      return null
    }

    return waitlists
  }

  public async getOrganDonation(
    auth: Auth,
    locale: string,
  ): Promise<OrganDonorDto | null> {
    const organDonation = await withAuthContext(auth, () =>
      data(
        meDonorStatusControllerGetOrganDonorStatusV1({
          query: {
            locale: this.mapLocale(locale),
          },
        }),
      ),
    )

    if (!organDonation) {
      this.logger.debug('No organ donations data returned')
      return null
    }

    return organDonation
  }

  public async updateOrganDonation(
    auth: Auth,
    input: UpdateOrganDonorDto,
    locale: string,
  ): Promise<void> {
    await withAuthContext(auth, () =>
      data(
        meDonorStatusControllerUpdateOrganDonorStatusV1({
          body: input,
          query: {
            locale: this.mapLocale(locale),
          },
        }),
      ),
    )
  }

  public async getDonationExceptions(
    auth: Auth,
    locale: string,
  ): Promise<Array<OrganDto> | null> {
    const donationExceptions = await withAuthContext(auth, () =>
      data(
        donationExceptionControllerGetOrgansV1({
          query: {
            locale: this.mapLocale(locale),
          },
        }),
      ),
    )

    if (!donationExceptions) {
      this.logger.debug('No organ donations exceptions returned')
      return null
    }

    return donationExceptions
  }

  /* Pregnancy */
  public async hasActivePregnancy(auth: Auth): Promise<boolean | null> {
    const result = await withAuthContext(auth, () =>
      data(mePregnancyControllerHasActivePregnancyV1()),
    )

    return result?.hasActivePregnancy ?? null
  }

  public async getActivePregnancy(
    auth: Auth,
  ): Promise<ActivePregnancyDto | null> {
    const result = await withAuthContext(auth, () =>
      data(mePregnancyControllerGetActivePregnancyV1()),
    )

    return result?.pregnancy ?? null
  }

  public async getPregnancyCommunications(
    auth: Auth,
    pregnancyId: string,
  ): Promise<CommunicationDto[] | null> {
    const communications = await withAuthContext(auth, () =>
      dataOr404Null(
        mePregnancyControllerGetPregnancyCommunicationsV1({
          path: { pregnancyId },
        }),
      ),
    )

    return communications ?? null
  }

  public async getPregnancyCommunicationDetail(
    auth: Auth,
    pregnancyId: string,
    communicationId: string,
  ): Promise<PregnancyCommunicationDetailDto | null> {
    const detail = await withAuthContext(auth, () =>
      dataOr404Null(
        mePregnancyControllerGetPregnancyCommunicationDetailV1({
          path: { pregnancyId, communicationId },
        }),
      ),
    )

    if (!detail) {
      return null
    }

    // The generator emits no response transformer for this union response,
    // so date fields arrive as ISO strings despite being typed as Date.
    return {
      ...detail,
      dateTime: detail.dateTime ? new Date(detail.dateTime) : undefined,
      lastUpdated: detail.lastUpdated
        ? new Date(detail.lastUpdated)
        : undefined,
      subject: detail.subject
        ? {
            ...detail.subject,
            date: detail.subject.date
              ? new Date(detail.subject.date)
              : undefined,
          }
        : undefined,
    }
  }

  public async getPregnancyMeasurements(
    auth: Auth,
    pregnancyId: string,
  ): Promise<ExaminationMeasurementDto[] | null> {
    const measurements = await withAuthContext(auth, () =>
      dataOr404Null(
        mePregnancyControllerGetPregnancyMeasurementsV1({
          path: { pregnancyId },
        }),
      ),
    )

    return measurements ?? null
  }

  public async getPregnancyDocuments(
    auth: Auth,
    pregnancyId: string,
  ): Promise<PregnancyDocumentDto[] | null> {
    const documents = await withAuthContext(auth, () =>
      dataOr404Null(
        mePregnancyControllerGetPregnancyDocumentsV1({
          path: { pregnancyId },
        }),
      ),
    )

    return documents ?? null
  }

  public async getQuestionnaires(
    auth: Auth,
    locale: Locale,
  ): Promise<QuestionnaireBaseDto[] | null> {
    const questionnaires = await withAuthContext(auth, () =>
      data(questionnaireControllerGetAllQuestionnairesV1()),
    )

    if (!questionnaires) {
      this.logger.debug(`No questionnaires data returned for locale ${locale}`)
      return null
    }

    return questionnaires
  }

  public async getQuestionnaire(
    auth: Auth,
    locale: Locale,
    id: string,
  ): Promise<QuestionnaireDetailDto | null> {
    const questionnaire = await withAuthContext(auth, () =>
      dataOr404Null(
        questionnaireControllerGetQuestionnaireDetailV1({
          path: {
            id: id,
          },
        }),
      ),
    )

    if (!questionnaire) {
      this.logger.debug('No questionnaire data returned')
      return null
    }

    return questionnaire
  }

  public async getQuestionnaireAnswered(
    auth: Auth,
    locale: Locale,
    id: string,
    submissionId: string,
  ): Promise<QuestionnaireSubmissionDetailDto | null> {
    try {
      this.logger.debug(`Fetching answered questionnaire`, { id, submissionId })

      const questionnaires = await withAuthContext(auth, () =>
        data(
          questionnaireControllerGetQuestionnaireSubmissionV1({
            path: {
              id,
              submissionId,
            },
          }),
        ),
      )

      if (!questionnaires) {
        this.logger.debug('No answered questionnaire data returned', {
          id,
          submissionId,
        })
        return null
      }

      // Ensure the response is an array
      if (!Array.isArray(questionnaires)) {
        this.logger.warn(
          'Unexpected response format for getQuestionnaireAnswered',
        )
      }

      return questionnaires
    } catch (error) {
      this.logger.error(`Error fetching questionnaire answered data`, {
        id,
        submissionId,
        error,
      })
      return null
    }
  }

  public async submitQuestionnaire(
    auth: Auth,
    locale: Locale,
    id: string,
    input: SubmitQuestionnaireDto,
  ): Promise<SubmitQuestionnaireResponseDto | null> {
    const submission = await withAuthContext(auth, () =>
      data(
        questionnaireControllerSubmitQuestionnaireV1({
          path: {
            id: id,
          },
          body: input,
        }),
      ),
    )

    if (!submission) {
      this.logger.debug('No questionnaire submission data returned')
      return null
    }

    return submission
  }

  /** Medicine Delegation */

  public async getMedicineDelegations(
    auth: Auth,
    locale: Locale,
    status: string[],
  ): Promise<Array<PrescriptionCommissionDto> | null> {
    const medicineDelegations = await withAuthContext(auth, () =>
      data(
        mePrescriptionCommissionControllerGetPrescriptionCommissionsV1({
          query: {
            status: status,
          },
        }),
      ),
    )
    if (!medicineDelegations) {
      return null
    }

    return medicineDelegations
  }

  public async putMedicineDelegation(
    auth: Auth,
    input: CreateOrUpdatePrescriptionCommissionDto,
  ) {
    return await withAuthContext(auth, () =>
      data(
        mePrescriptionCommissionControllerCreateOrUpdatePrescriptionCommissionV1(
          {
            body: input,
          },
        ),
      ),
    )
  }

  /* Patient Data Permits */

  public async getPermits(
    auth: Auth,
    locale: Locale,
  ): Promise<EuPatientConsentResponseDto | null> {
    const permits = await withAuthContext(auth, () =>
      data(
        mePatientConcentEuControllerGetEuPatientConsentForPatientV1({
          query: {
            locale: this.mapLocale(locale),
          },
        }),
      ),
    )

    return permits ?? null
  }

  public async getPermitCountries(
    auth: Auth,
    locale: Locale,
  ): Promise<ConsentCountryDto[] | null> {
    const countries = await withAuthContext(auth, () =>
      data(
        mePatientConcentEuControllerGetCountriesV1({
          query: {
            locale: this.mapLocale(locale),
          },
        }),
      ),
    )

    if (!countries) {
      return null
    }

    // Convert object with numeric keys to array
    if (typeof countries === 'object' && !Array.isArray(countries)) {
      return Object.values(
        countries as unknown as Record<string, ConsentCountryDto>,
      )
    }

    // If it's already an array, return as is
    if (Array.isArray(countries)) {
      return countries
    }

    return null
  }

  public async createPermit(
    auth: Auth,
    input: CreateEuPatientConsentDto,
  ): Promise<EuPatientConsentResponseDto | null> {
    const result = await withAuthContext(auth, () =>
      data(
        mePatientConcentEuControllerCreateEuPatientConsentForPatientV1({
          body: input,
        }),
      ),
    )

    return result ?? null
  }

  public async deactivatePermit(auth: Auth): Promise<unknown> {
    return await withAuthContext(auth, () =>
      data(
        mePatientConcentEuControllerDeactivateEuPatientConsentForPatientV1(),
      ),
    )
  }

  /* Appointments */
  public async getAppointments(
    auth: Auth,
    from?: Date,
    statuses?: UserVisibleAppointmentStatuses[],
  ): Promise<AppointmentBaseDto[] | null> {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const defaultFrom = today

    const appointments = await withAuthContext(auth, () =>
      data(
        meAppointmentControllerGetPatientAppointmentsV1({
          query: {
            fromStartTime: from ?? defaultFrom,
            status: statuses,
          },
        }),
      ),
    )

    return appointments ?? null
  }

  public async getPaginatedAppointments(
    auth: Auth,
    query?: MeAppointmentControllerGetPatientAppointmentsV2V2Data['query'],
  ): Promise<PaginatedAppointmentsDto | null> {
    const page = await withAuthContext(auth, () =>
      data(meAppointmentControllerGetPatientAppointmentsV2V2({ query })),
    )

    return page ?? null
  }

  public async getAppointmentById(
    auth: Auth,
    id: string,
  ): Promise<AppointmentDetailDto | null> {
    const appointment = await withAuthContext(auth, () =>
      dataOr404Null(
        meAppointmentControllerGetPatientAppointmentByIdV1({
          path: { id },
        }),
      ),
    )

    return appointment ?? null
  }

  public async cancelAppointment(
    auth: Auth,
    id: string,
  ): Promise<CancelAppointmentResult> {
    try {
      await withAuthContext(auth, () =>
        data(
          meAppointmentControllerCancelAppointmentV1({
            path: { id },
          }),
        ),
      )

      return 'CANCELLED'
    } catch (e) {
      if (e instanceof FetchError) {
        const mapped = this.mapCancelAppointmentAnswer(e)
        if (mapped) {
          return mapped
        }
      }
      throw e
    }
  }

  /*
   * Refusals and timeouts arrive as problem documents with content type
   * application/json, so FetchError.problem is never set and the parsed
   * document is on FetchError.body (logErrorResponseBody is enabled).
   */
  private mapCancelAppointmentAnswer(
    e: FetchError,
  ): CancelAppointmentResult | undefined {
    const body = e.body as { errorCode?: string } | undefined
    if (!body || typeof body !== 'object') {
      return undefined
    }

    if (e.status === 409) {
      if (
        body.errorCode === CancelAppointmentConflictReason.CANCELLATION_REFUSED
      ) {
        return 'REFUSED'
      }

      const blockedReasons: string[] = [
        CancelAppointmentConflictReason.NOT_CANCELLABLE,
        CancelAppointmentConflictReason.CANCELLATION_DEADLINE_PASSED,
        CancelAppointmentConflictReason.UNSUPPORTED_CANCEL_METHOD,
        CancelAppointmentConflictReason.INVALID_STATUS,
      ]
      if (body.errorCode && blockedReasons.includes(body.errorCode)) {
        return 'BLOCKED'
      }
    }

    if (e.status === 504 && body.errorCode === 'ACK_NOT_CONFIRMED') {
      return 'UNCONFIRMED'
    }

    return undefined
  }

  /* Conversations (Health Messages) */

  public async getConversations(
    auth: Auth,
    status?: ConversationStatusFilter,
    starred?: boolean,
  ): Promise<ConversationBaseDto[] | null> {
    const conversations = await withAuthContext(auth, () =>
      data(
        meConversationControllerGetConversationsV1({
          query: { status, starred },
        }),
      ),
    )

    return conversations ?? null
  }

  public async getPaginatedConversations(
    auth: Auth,
    query?: MeConversationControllerGetConversationsV2V2Data['query'],
  ): Promise<PaginatedConversationsDto | null> {
    const conversations = await withAuthContext(auth, () =>
      data(meConversationControllerGetConversationsV2V2({ query })),
    )

    return conversations ?? null
  }

  public async getConversation(
    auth: Auth,
    id: string,
  ): Promise<ConversationDetailDto | null> {
    const conversation = await withAuthContext(auth, () =>
      data(
        meConversationControllerGetConversationByIdV1({
          path: { id },
        }),
      ),
    )

    return conversation ?? null
  }

  public async createConversation(
    auth: Auth,
    input: CreateConversationRequestDto,
  ): Promise<ConversationDetailDto | null> {
    const conversation = await withAuthContext(auth, () =>
      data(
        meConversationControllerCreateConversationV1({
          body: input,
        }),
      ),
    )

    return conversation ?? null
  }

  public async replyToConversation(
    auth: Auth,
    id: string,
    input: CreateReplyRequestDto,
  ): Promise<ConversationDetailDto | null> {
    const conversation = await withAuthContext(auth, () =>
      data(
        meConversationControllerReplyToConversationV1({
          path: { id },
          body: input,
        }),
      ),
    )

    return conversation ?? null
  }

  public async markConversationAsRead(auth: Auth, id: string): Promise<void> {
    await withAuthContext(auth, () =>
      data(meConversationControllerMarkConversationAsReadV1({ path: { id } })),
    )
  }

  public async archiveConversation(auth: Auth, id: string): Promise<void> {
    await withAuthContext(auth, () =>
      data(meConversationControllerArchiveConversationV1({ path: { id } })),
    )
  }

  public async unarchiveConversation(auth: Auth, id: string): Promise<void> {
    await withAuthContext(auth, () =>
      data(meConversationControllerUnarchiveConversationV1({ path: { id } })),
    )
  }

  public async starConversation(auth: Auth, id: string): Promise<void> {
    await withAuthContext(auth, () =>
      data(meConversationControllerStarConversationV1({ path: { id } })),
    )
  }

  public async unstarConversation(auth: Auth, id: string): Promise<void> {
    await withAuthContext(auth, () =>
      data(meConversationControllerUnstarConversationV1({ path: { id } })),
    )
  }

  public async getMessageAttachment(
    auth: Auth,
    conversationId: string,
    messageId: string,
    attachmentId: number,
  ): Promise<AttachmentDownloadResult | null> {
    try {
      const result = await withAuthContext(auth, () =>
        meConversationControllerGetMessageAttachmentV1({
          path: { id: conversationId, messageId, attachmentId },
          parseAs: 'arrayBuffer',
        }),
      )
      if (!result.data) return null
      return {
        status: 200,
        data: result.data as ArrayBuffer,
        contentType:
          result.response.headers.get('content-type') ??
          'application/octet-stream',
      }
    } catch (error) {
      if (error instanceof FetchError && error.status === 404) {
        return null
      }

      if (error instanceof FetchError && error.status === 402) {
        const body = (error.problem ??
          error.body ??
          {}) as PaymentRequiredProblemResponse
        return {
          status: 402,
          resourceType: body.resourceType ?? 'CERTIFICATE',
          resourceId: body.resourceId,
        }
      }
      throw error
    }
  }

  public async getMessagingRecipients(
    auth: Auth,
    locale?: Locale,
  ): Promise<MessagingRecipientDto[] | null> {
    const recipients = await withAuthContext(auth, () =>
      data(
        meMessagingRecipientControllerGetMessagingRecipientsV1({
          query: { locale },
        }),
      ),
    )

    return recipients ?? null
  }

  /* Certificates */

  public async createCertificateRequest(
    auth: Auth,
    input: CreateCertificateRequestBody,
  ): Promise<CertificateRequestDto | null> {
    const request = await withAuthContext(auth, () =>
      data(
        meCertificateControllerCreateCertificateRequestV1({
          // See CreateCertificateRequestBody for why this cast is safe.
          body: input as unknown as CreateCertificateRequestDto,
        }),
      ),
    )

    return request ?? null
  }

  public async getCertificate(
    auth: Auth,
    id: string,
  ): Promise<CertificateDto | null> {
    const certificate = await withAuthContext(auth, () =>
      dataOr404Null(
        meCertificateControllerGetCertificateV1({
          path: { id },
        }),
      ),
    )

    return certificate ?? null
  }

  public async createCertificatePaymentIntent(
    auth: Auth,
    id: string,
    input: CreateCertificatePaymentIntentDto,
    locale?: Locale,
  ): Promise<PaymentIntentDto | null> {
    const intent = await withAuthContext(auth, () =>
      data(
        meCertificateControllerCreatePaymentIntentV1({
          path: { id },
          body: input,
          query: { locale },
        }),
      ),
    )

    return intent ?? null
  }

  /* Treatments */

  public async getTreatments(auth: Auth): Promise<TreatmentBaseDto[] | null> {
    const treatments = await withAuthContext(auth, () =>
      data(meTreatmentControllerGetTreatmentsV1()),
    )

    return treatments ?? null
  }

  public async getTreatment(
    auth: Auth,
    id: string,
  ): Promise<TreatmentDetailDto | null> {
    const treatment = await withAuthContext(auth, () =>
      dataOr404Null(
        meTreatmentControllerGetTreatmentV1({
          path: { id },
        }),
      ),
    )

    return treatment ?? null
  }

  public async getTreatmentQuestionnaires(
    auth: Auth,
    id: string,
  ): Promise<QuestionnaireBaseDto[] | null> {
    const questionnaires = await withAuthContext(auth, () =>
      data(
        meTreatmentControllerGetTreatmentQuestionnairesV1({
          path: { id },
        }),
      ),
    )

    return questionnaires ?? null
  }

  public async getTreatmentDocuments(
    auth: Auth,
    id: string,
  ): Promise<TreatmentDocumentDto[] | null> {
    const documents = await withAuthContext(auth, () =>
      data(
        meTreatmentControllerGetTreatmentDocumentsV1({
          path: { id },
        }),
      ),
    )

    return documents ?? null
  }
}
