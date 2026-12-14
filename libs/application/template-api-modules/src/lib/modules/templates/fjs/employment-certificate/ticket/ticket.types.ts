/**
 * Why staff need a ticket:
 * - `manualProcessing`: the API accepted the request, and staff handle it (a
 *   comment, or a problem in the chosen institutions).
 * - `apiFailed`: the API didn't answer, or failed with a 5xx. A case may or
 *   may not exist; staff find it by the idempotency key.
 */
export type TicketReason = 'manualProcessing' | 'apiFailed'

/** What Fjársýsla ríkisins' staff need to handle the request. */
export interface EmploymentCertificateTicket {
  reason: TicketReason
  /** Also the `Idempotency-Key` of the API request, so it links the two. */
  applicationId: string
  /** Only when the API accepted the request. */
  caseId?: string
  /** Only when the API call failed. */
  apiError?: {
    status?: number
    code?: string
    requestId?: string
    /** The API answered 2xx, but without the case. */
    unusableAnswer?: boolean
  }
  applicant: {
    name: string
    nationalId: string
    /** The applicant's profile may have no email. */
    email?: string
  }
  /** The name is missing when the history couldn't be fetched again. */
  institutions: Array<{ id: string; name?: string }>
  includeUnion: boolean
  comment?: string
}

export interface EmploymentCertificateTicketSender {
  createTicket(
    ticket: EmploymentCertificateTicket,
  ): Promise<{ ticketId: string }>
}

/** The longest one `createTicket` call may take. */
export const TICKET_SENDER_TIMEOUT = 10000

export const EMPLOYMENT_CERTIFICATE_TICKET_SENDER = Symbol(
  'EMPLOYMENT_CERTIFICATE_TICKET_SENDER',
)

/** Thrown by a sender that has no service to send tickets to. */
export class TicketSenderNotConfiguredError extends Error {
  constructor() {
    super('The employment certificate ticket sender is not configured')
    this.name = 'TicketSenderNotConfiguredError'
  }
}

/**
 * The service desk refused the ticket or didn't answer. `error` is the
 * gateway's fixed error text, never user data.
 */
export class TicketCreateError extends Error {
  constructor(
    readonly retryable: boolean,
    readonly status?: number,
    readonly error?: string,
  ) {
    super(`The employment certificate ticket failed (${status ?? 'no answer'})`)
    this.name = 'TicketCreateError'
  }
}
