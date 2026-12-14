import { FetchError } from '@island.is/clients/middlewares'
import { Response } from 'node-fetch'
import { MilliMalaTicketSender } from './milli-mala-ticket-sender'
import type { EmploymentCertificateTicket } from './ticket.types'
import {
  TicketCreateError,
  TicketSenderNotConfiguredError,
} from './ticket.types'

const fetchMock = jest.fn()

jest.mock('@island.is/clients/middlewares', () => ({
  ...jest.requireActual('@island.is/clients/middlewares'),
  createEnhancedFetch: () => fetchMock,
}))

const API_KEY = 'test-api-key'

const config = {
  baseUrl: 'https://gateway.example',
  apiKey: API_KEY,
  brandId: 'brand-1',
  environment: 'dev',
  isConfigured: true,
}

const ticket: EmploymentCertificateTicket = {
  reason: 'manualProcessing',
  applicationId: '6f3a2b1c-0000-4000-8000-000000000000',
  caseId: 'case-1',
  applicant: { name: 'Gervimaður Prófun', nationalId: '0101302399' },
  institutions: [{ id: 'inst-b', name: 'Prófunarstofnun B' }],
  includeUnion: false,
  comment: 'Vantar starf.',
}

const created = (body: unknown = { success: true, ticket_id: 123456 }) =>
  new Response(JSON.stringify(body), {
    status: 201,
    headers: { 'content-type': 'application/json' },
  })

const failed = (status: number, error?: string) =>
  FetchError.build(
    new Response(JSON.stringify(error ? { error } : {}), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  )

const sender = (overrides: Partial<typeof config> = {}) =>
  new MilliMalaTicketSender({ ...config, ...overrides })

const callOf = (index = 0) => {
  const [url, init] = fetchMock.mock.calls[index]
  return { url, init, body: JSON.parse(init.body) }
}

describe('MilliMalaTicketSender', () => {
  beforeEach(() => {
    fetchMock.mockReset()
  })

  it('creates the ticket with the key, the brand and an idempotency key', async () => {
    fetchMock.mockResolvedValue(created())

    await expect(sender().createTicket(ticket)).resolves.toEqual({
      ticketId: '123456',
    })

    const { url, init, body } = callOf()
    expect(url).toBe('https://gateway.example/v1/tickets/create')
    expect(init.method).toBe('POST')
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      'X-Api-Key': API_KEY,
    })
    expect(init.headers['Idempotency-Key']).toMatch(
      new RegExp(`^starfsvottord-${ticket.applicationId}-[0-9a-f]{16}$`),
    )
    expect(body.ticket.brand_id).toBe('brand-1')
    expect(body.ticket.subject).toBe(
      '[TEST] Starfsvottorð – handvirk yfirferð – case-1',
    )
  })

  it('sends the same idempotency key for the same ticket, and another for other content', async () => {
    fetchMock.mockImplementation(async () => created())

    await sender().createTicket(ticket)
    await sender().createTicket(ticket)
    await sender().createTicket({ ...ticket, includeUnion: true })

    const keys = fetchMock.mock.calls.map(
      ([, init]) => init.headers['Idempotency-Key'],
    )
    expect(keys[0]).toBe(keys[1])
    expect(keys[2]).not.toBe(keys[0])
  })

  it.each([
    ['the key', { apiKey: undefined }],
    ['the brand', { brandId: undefined }],
  ])('is not configured without %s', async (_name, overrides) => {
    await expect(sender(overrides).createTicket(ticket)).rejects.toBeInstanceOf(
      TicketSenderNotConfiguredError,
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    [500, 'Internal server error', true],
    [502, 'Zendesk ticket creation failed', true],
    [400, 'Invalid request', false],
    [401, 'Invalid or missing API key', false],
    [409, 'Idempotency-Key already used with a different request', false],
    [422, 'Ticket rejected by Zendesk validation', false],
  ])('fails on a %i, retryable: %s', async (status, errorText, retryable) => {
    fetchMock.mockRejectedValue(await failed(status, errorText as string))

    const error = await sender()
      .createTicket(ticket)
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(TicketCreateError)
    expect(error).toMatchObject({ status, error: errorText, retryable })
  })

  it('fails as retryable without an answer', async () => {
    fetchMock.mockRejectedValue(
      Object.assign(new Error(), { name: 'AbortError' }),
    )

    await expect(sender().createTicket(ticket)).rejects.toMatchObject({
      name: 'TicketCreateError',
      retryable: true,
      status: undefined,
    })
  })

  it('fails as retryable when the answer has no ticket ID', async () => {
    fetchMock.mockResolvedValue(created({ success: true }))

    await expect(sender().createTicket(ticket)).rejects.toMatchObject({
      name: 'TicketCreateError',
      retryable: true,
      status: 201,
    })
  })

  it('never puts the key in an error', async () => {
    fetchMock.mockRejectedValue(await failed(401, 'Invalid or missing API key'))

    const error = await sender()
      .createTicket(ticket)
      .catch((e: unknown) => e)

    expect(JSON.stringify(error)).not.toContain(API_KEY)
    expect((error as Error).message).not.toContain(API_KEY)
  })
})
