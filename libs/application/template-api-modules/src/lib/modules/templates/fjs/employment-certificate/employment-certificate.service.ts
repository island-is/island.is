import { Inject, Injectable } from '@nestjs/common'
import { ApplicationTypes } from '@island.is/application/types'
import {
  DeliveryStatus,
  EmploymentEligibility,
  EmploymentHistoryPreview,
  SubmitApplicationResult,
  employmentCertificateErrors as errors,
} from '@island.is/application/templates/fjs/employment-certificate'
import {
  EmploymentCertificateClientNotConfiguredError,
  EmploymentCertificateClientResultMissingError,
  EmploymentCertificateClientService,
  getEmploymentCertificateClientProblem,
  isPreviewChanged,
} from '@island.is/clients/fjs/employment-certificate'
import type { EmploymentCertificateDeliveryStatus } from '@island.is/clients/fjs/employment-certificate'
import { AuditService } from '@island.is/nest/audit'
import { TemplateApiError } from '@island.is/nest/problem'
import { LOGGER_PROVIDER } from '@island.is/logging'
import type { Logger } from '@island.is/logging'
import { BaseTemplateApiService } from '../../../base-template-api.service'
import { TemplateApiModuleActionProps } from '../../../../types'
import { CertificateRequest, getCertificateRequest } from './utils/request'
import { getTicket } from './utils/ticket'
import {
  EMPLOYMENT_CERTIFICATE_TICKET_SENDER,
  TicketCreateError,
  TicketSenderNotConfiguredError,
} from './ticket/ticket.types'
import type {
  EmploymentCertificateTicket,
  EmploymentCertificateTicketSender,
} from './ticket/ticket.types'

// `ticketPreview` is the history fetched again for the ticket.
type Operation = 'eligibility' | 'preview' | 'submit' | 'ticketPreview'

const TICKET_ATTEMPTS = 2
const TICKET_RETRY_DELAY = 500

// Deployed environments run with NODE_ENV=production.
const isLocalRun = () => process.env.NODE_ENV !== 'production'

const unavailable = {
  title: errors.unavailableTitle,
  summary: errors.unavailableSummary,
}
const submitFailed = {
  title: errors.submitFailedTitle,
  summary: errors.submitFailedSummary,
}
const previewChanged = {
  title: errors.previewChangedTitle,
  summary: errors.previewChangedSummary,
}

const deliveryStatuses: Record<
  EmploymentCertificateDeliveryStatus,
  DeliveryStatus
> = {
  sent_to_mailbox: DeliveryStatus.SENT_TO_MAILBOX,
  processing: DeliveryStatus.PROCESSING,
  closed: DeliveryStatus.CLOSED,
}

/**
 * A failed API call. `retryable` when there was no answer, a 5xx or an
 * unusable answer: the request may have reached the API, so it is tried again
 * with the same key, and staff get a ticket if it still fails.
 */
interface ApiFailure {
  error: TemplateApiError
  retryable: boolean
  apiError: NonNullable<EmploymentCertificateTicket['apiError']>
}

type ApiResult<T> = { ok: true; value: T } | { ok: false; failure: ApiFailure }

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

@Injectable()
export class EmploymentCertificateService extends BaseTemplateApiService {
  constructor(
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    private readonly client: EmploymentCertificateClientService,
    private readonly auditService: AuditService,
    @Inject(EMPLOYMENT_CERTIFICATE_TICKET_SENDER)
    private readonly ticketSender: EmploymentCertificateTicketSender,
  ) {
    super(ApplicationTypes.EMPLOYMENT_CERTIFICATE)
  }

  async getEmploymentEligibility({
    application,
    auth,
  }: TemplateApiModuleActionProps): Promise<EmploymentEligibility> {
    const eligibility = await this.callApi('eligibility', application.id, () =>
      this.client.getEligibility(auth),
    )

    if (!eligibility.hasEmploymentHistory) {
      throw new TemplateApiError(
        { title: errors.noHistoryTitle, summary: errors.noHistorySummary },
        400,
      )
    }
    return eligibility
  }

  async getEmploymentHistoryPreview({
    application,
    auth,
  }: TemplateApiModuleActionProps): Promise<EmploymentHistoryPreview> {
    return this.callApi('preview', application.id, () =>
      this.client.getPreview(auth),
    )
  }

  /**
   * Sends the request to the API first. Staff get a service desk ticket when
   * the API says they handle the request (`manualProcessing`), or when the API
   * call failed without an answer or with a 5xx: then the ticket carries the
   * error and the idempotency key, so staff can find a case if one was made.
   * When a needed ticket can't be created, the submit fails; a retry is safe,
   * because the API and the gateway both return what they already created.
   */
  async submitApplication({
    application,
    auth,
  }: TemplateApiModuleActionProps): Promise<SubmitApplicationResult> {
    const request = getCertificateRequest(application.answers)
    if (!request) {
      throw new TemplateApiError(submitFailed, 400)
    }

    // One key per application: a retry gets the stored case back instead of
    // creating another one.
    const submitted = await this.tryApi('submit', application.id, () =>
      this.client.submitRequest(auth, {
        ...request,
        idempotencyKey: application.id,
      }),
    )

    if (!submitted.ok) {
      const { failure } = submitted
      if (!failure.retryable) {
        throw failure.error
      }
      const ticketId = await this.createTicket(application, auth, request, {
        reason: 'apiFailed',
        apiError: failure.apiError,
      })
      if (!ticketId) {
        throw failure.error
      }
      return this.accepted(application.id, auth, {
        ticketId,
        // Staff handle the request by hand.
        deliveryStatus: DeliveryStatus.PROCESSING,
      })
    }

    const { caseId, deliveryStatus, manualProcessing } = submitted.value
    const ticketId = manualProcessing
      ? await this.createTicket(application, auth, request, {
          reason: 'manualProcessing',
          caseId,
        })
      : undefined

    return this.accepted(
      application.id,
      auth,
      {
        caseId,
        ...(ticketId ? { ticketId } : {}),
        // The template treats any accepted request that isn't sent or closed
        // as processing.
        deliveryStatus:
          deliveryStatuses[deliveryStatus] ?? DeliveryStatus.PROCESSING,
      },
      manualProcessing,
    )
  }

  private accepted(
    applicationId: string,
    auth: TemplateApiModuleActionProps['auth'],
    result: SubmitApplicationResult,
    manualProcessing?: boolean,
  ): SubmitApplicationResult {
    // `manualProcessing` is logged but never stored: the applicant can read
    // the stored result, and the API says it must not be shown to them. Never
    // the comment: it is free text and can contain personal data.
    const meta = {
      ...result,
      ...(manualProcessing !== undefined ? { manualProcessing } : {}),
    }
    this.auditService.audit({
      auth,
      action: 'requestEmploymentCertificate',
      resources: applicationId,
      meta,
    })
    this.logger.info('Employment certificate requested', {
      applicationId,
      ...meta,
    })
    return result
  }

  /**
   * Creates the ticket, trying once more after a 5xx or no answer. Returns
   * undefined only when no sender is set up in a local run; otherwise a
   * failure fails the submit.
   */
  private async createTicket(
    application: TemplateApiModuleActionProps['application'],
    auth: TemplateApiModuleActionProps['auth'],
    request: CertificateRequest,
    details: Pick<
      EmploymentCertificateTicket,
      'reason' | 'caseId' | 'apiError'
    >,
  ): Promise<string | undefined> {
    // The institutions' names aren't stored. Without the history, the ticket
    // lists their IDs.
    const preview = await this.tryApi('ticketPreview', application.id, () =>
      this.client.getPreview(auth),
    )
    const ticket = getTicket(
      application,
      auth,
      request,
      details,
      preview.ok ? preview.value : undefined,
    )
    const ids = {
      applicationId: application.id,
      reason: details.reason,
      ...(details.caseId ? { caseId: details.caseId } : {}),
    }

    for (let attempt = 1; attempt <= TICKET_ATTEMPTS; attempt++) {
      try {
        const { ticketId } = await this.ticketSender.createTicket(ticket)
        this.logger.info('Employment certificate ticket created', {
          ...ids,
          ticketId,
        })
        return ticketId
      } catch (error) {
        // The gateway's error texts are fixed and hold no user data.
        const meta = {
          ...ids,
          attempt,
          errorName: error instanceof Error ? error.name : undefined,
          status: error instanceof TicketCreateError ? error.status : undefined,
          error: error instanceof TicketCreateError ? error.error : undefined,
        }

        if (error instanceof TicketSenderNotConfiguredError) {
          if (isLocalRun()) {
            this.logger.warn(
              'Employment certificate ticket skipped: no sender is configured',
              meta,
            )
            return undefined
          }
          this.logger.error('Employment certificate ticket failed', meta)
          throw new TemplateApiError(submitFailed, 503)
        }

        const retry =
          error instanceof TicketCreateError &&
          error.retryable &&
          attempt < TICKET_ATTEMPTS
        if (!retry) {
          this.logger.error('Employment certificate ticket failed', meta)
          throw new TemplateApiError(submitFailed, 502)
        }
        this.logger.warn('Employment certificate ticket failed', meta)
        await wait(TICKET_RETRY_DELAY)
      }
    }

    // Not reached: the last attempt returns or throws.
    throw new TemplateApiError(submitFailed, 502)
  }

  private async callApi<T>(
    operation: Operation,
    applicationId: string,
    call: () => Promise<T>,
  ): Promise<T> {
    const result = await this.tryApi(operation, applicationId, call)
    if (!result.ok) {
      throw result.failure.error
    }
    return result.value
  }

  /**
   * Fails with 409 only when the history changed after the applicant saw it,
   * which the template acts on. Otherwise 502 when the API refused the call or
   * sent an unusable answer, and 503 when there was no answer (not
   * configured, network error or timeout). A submit without an answer or with
   * a 5xx is tried once more; the same idempotency key makes that safe.
   */
  private async tryApi<T>(
    operation: Operation,
    applicationId: string,
    call: () => Promise<T>,
    attempt = 1,
  ): Promise<ApiResult<T>> {
    try {
      return { ok: true, value: await call() }
    } catch (error) {
      const problem = await getEmploymentCertificateClientProblem(error)
      const isUnusableAnswer =
        error instanceof EmploymentCertificateClientResultMissingError
      const isNotConfigured =
        error instanceof EmploymentCertificateClientNotConfiguredError
      // The client's own errors have fixed messages without user data.
      const isClientError = isUnusableAnswer || isNotConfigured
      const meta = {
        operation,
        applicationId,
        attempt,
        status: problem?.status,
        code: problem?.code,
        requestId: problem?.requestId,
        errorName: error instanceof Error ? error.name : undefined,
        errorMessage: isClientError ? error.message : undefined,
      }

      if (isPreviewChanged(problem)) {
        this.logger.info('Employment certificate history changed', meta)
        return {
          ok: false,
          failure: {
            error: new TemplateApiError(previewChanged, 409),
            retryable: false,
            apiError: {},
          },
        }
      }

      if (problem?.status === 409) {
        // The same idempotency key came with a different body. The answers
        // can't change between retries, so this shouldn't happen.
        this.logger.error('Employment certificate API call failed', meta)
      } else {
        this.logger.warn('Employment certificate API call failed', meta)
      }

      const hadNoAnswer = !problem && !isClientError
      const retryable =
        hadNoAnswer || isUnusableAnswer || (problem?.status ?? 0) >= 500
      if (operation === 'submit' && retryable && attempt === 1) {
        return this.tryApi(operation, applicationId, call, attempt + 1)
      }

      return {
        ok: false,
        failure: {
          error: new TemplateApiError(
            operation === 'submit' ? submitFailed : unavailable,
            problem || isUnusableAnswer ? 502 : 503,
          ),
          retryable,
          apiError: {
            ...(problem?.status ? { status: problem.status } : {}),
            ...(problem?.code ? { code: problem.code } : {}),
            ...(problem?.requestId ? { requestId: problem.requestId } : {}),
          },
        },
      }
    }
  }
}
