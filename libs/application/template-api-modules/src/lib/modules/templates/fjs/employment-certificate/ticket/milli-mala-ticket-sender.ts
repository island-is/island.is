import { createHash } from 'crypto'
import { Inject, Injectable } from '@nestjs/common'
import type { ConfigType } from '@island.is/nest/config'
import { FetchError, createEnhancedFetch } from '@island.is/clients/middlewares'
import { EmploymentCertificateTicketConfig } from './ticket.config'
import { getTicketBody } from './ticket-body'
import {
  EmploymentCertificateTicket,
  EmploymentCertificateTicketSender,
  TICKET_SENDER_TIMEOUT,
  TicketCreateError,
  TicketSenderNotConfiguredError,
} from './ticket.types'

const readError = async (error: FetchError): Promise<string | undefined> => {
  try {
    const body = (await error.response.clone().json()) as { error?: unknown }
    return typeof body?.error === 'string' ? body.error : undefined
  } catch {
    return undefined
  }
}

/**
 * Creates tickets through Digital Iceland's milli-mála gateway. Its
 * `Idempotency-Key` returns the original ticket for the same key and body for
 * 2 hours, and refuses the same key with another body. So the key is derived
 * from the body: a retry finds the ticket it may already have created, and a
 * ticket with other content, such as another error, gets its own.
 */
@Injectable()
export class MilliMalaTicketSender
  implements EmploymentCertificateTicketSender
{
  private readonly fetch = createEnhancedFetch({
    name: 'employment-certificate-ticket',
    organizationSlug: 'fjarsysla-rikisins',
    timeout: TICKET_SENDER_TIMEOUT,
    // The error bodies hold only fixed texts, read below.
    logErrorResponseBody: false,
  })

  constructor(
    @Inject(EmploymentCertificateTicketConfig.KEY)
    private readonly config: ConfigType<
      typeof EmploymentCertificateTicketConfig
    >,
  ) {}

  async createTicket(
    ticket: EmploymentCertificateTicket,
  ): Promise<{ ticketId: string }> {
    const { apiKey, brandId, baseUrl, environment } = this.config
    if (!apiKey || !brandId) {
      throw new TicketSenderNotConfiguredError()
    }

    const body = JSON.stringify(getTicketBody(ticket, { brandId, environment }))
    const hash = createHash('sha256').update(body).digest('hex').slice(0, 16)

    let response
    try {
      response = await this.fetch(`${baseUrl}/v1/tickets/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Api-Key': apiKey,
          'Idempotency-Key': `starfsvottord-${ticket.applicationId}-${hash}`,
        },
        body,
      })
    } catch (error) {
      if (error instanceof FetchError) {
        throw new TicketCreateError(
          error.status >= 500,
          error.status,
          await readError(error),
        )
      }
      // No answer: a timeout, a network error or an open circuit.
      throw new TicketCreateError(true)
    }

    const result = (await response.json().catch(() => undefined)) as
      | { ticket_id?: unknown }
      | undefined
    const ticketId = result?.ticket_id
    if (typeof ticketId !== 'number' && typeof ticketId !== 'string') {
      // The ticket may exist; the same key and body return it.
      throw new TicketCreateError(true, response.status)
    }
    return { ticketId: String(ticketId) }
  }
}
