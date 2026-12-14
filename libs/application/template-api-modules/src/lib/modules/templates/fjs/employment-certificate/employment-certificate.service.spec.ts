import type { ApplicationWithAttachments } from '@island.is/application/types'
import type { User } from '@island.is/auth-nest-tools'
import type { Logger } from '@island.is/logging'
import {
  DeliveryStatus,
  employmentCertificateErrors as errors,
} from '@island.is/application/templates/fjs/employment-certificate'
import {
  EmploymentCertificateClientNotConfiguredError,
  EmploymentCertificateClientResultMissingError,
} from '@island.is/clients/fjs/employment-certificate'
import type {
  EmploymentCertificateClientConfig,
  EmploymentCertificateClientService,
} from '@island.is/clients/fjs/employment-certificate'
import type { ConfigType } from '@island.is/nest/config'
import { FetchError } from '@island.is/clients/middlewares'
import { TemplateApiError } from '@island.is/nest/problem'
import { EmploymentCertificateService } from './employment-certificate.service'
import {
  TicketCreateError,
  TicketSenderNotConfiguredError,
} from './ticket/ticket.types'
import type { EmploymentCertificateTicketSender } from './ticket/ticket.types'

const auth = {
  nationalId: '0101302399',
  authorization: 'Bearer test-token',
} as User

const COMMENT = 'Vantar starf hjá Prófunarstofnun D, sjá 0101302399.'
const FULL_NAME = 'Gervimaður Prófun'
const EMAIL = 'gervimadur@example.com'

const preview = {
  previewVersion: 'v2:preview-1',
  institutions: [
    { id: 'inst-a', name: 'Prófunarstofnun A', from: '2020-01-01', to: null },
    { id: 'inst-b', name: 'Prófunarstofnun B', from: '2021-01-01', to: null },
    { id: 'inst-c', name: 'Prófunarstofnun C', from: '2022-01-01', to: null },
  ],
}

const baseAnswers = {
  previewVersion: 'v2:preview-1',
  institutionIds: ['inst-b', 'inst-c'],
}

const applicationWith = (
  answers: Record<string, unknown> = {},
): ApplicationWithAttachments =>
  ({
    id: '6f3a2b1c-0000-4000-8000-000000000000',
    state: 'draft',
    externalData: {
      nationalRegistry: { data: { fullName: FULL_NAME } },
      userProfile: { data: { email: EMAIL } },
    },
    answers: { ...baseAnswers, ...answers },
  } as unknown as ApplicationWithAttachments)

const expectTemplateApiError = async (
  promise: Promise<unknown>,
  status: number,
) => {
  const error = await promise.catch((e: unknown) => e)
  expect(error).toBeInstanceOf(TemplateApiError)
  expect((error as TemplateApiError).problem.status).toBe(status)
  return error as TemplateApiError
}

const errorReasonOf = (error: TemplateApiError) =>
  (error.problem as unknown as { errorReason: unknown }).errorReason

const apiError = (status: number, code?: string) =>
  FetchError.buildMock(
    { status, headers: { 'content-type': 'application/json' } },
    JSON.stringify({
      ...(code && { code }),
      error: 'free text from the API',
      requestId: 'request-1',
    }),
  )

const timeoutError = () => Object.assign(new Error(), { name: 'AbortError' })

describe('EmploymentCertificateService', () => {
  const info = jest.fn()
  const warn = jest.fn()
  const error = jest.fn()
  const logger = { info, warn, error } as unknown as Logger
  const getEligibility = jest.fn()
  const getPreview = jest.fn()
  const submitRequest = jest.fn()
  const client = {
    getEligibility,
    getPreview,
    submitRequest,
  } as unknown as EmploymentCertificateClientService
  const createTicket = jest.fn()
  const ticketSender = { createTicket } as EmploymentCertificateTicketSender
  const clientConfig = { fetchTimeout: 20000 } as ConfigType<
    typeof EmploymentCertificateClientConfig
  >
  const service = new EmploymentCertificateService(
    logger,
    client,
    ticketSender,
    clientConfig,
  )
  const props = (application = applicationWith()) => ({
    application,
    auth,
    currentUserLocale: 'is' as const,
  })

  const everythingLogged = () =>
    JSON.stringify([
      ...info.mock.calls,
      ...warn.mock.calls,
      ...error.mock.calls,
    ])

  const requestedLogs = () =>
    info.mock.calls.filter(
      ([message]) => message === 'Employment certificate requested',
    )

  beforeEach(() => {
    jest.resetAllMocks()
    getPreview.mockResolvedValue(preview)
    createTicket.mockResolvedValue({ ticketId: 'ticket-1' })
  })

  describe('getEmploymentEligibility', () => {
    it('asks the API as the applicant and lets them continue', async () => {
      getEligibility.mockResolvedValue({ hasEmploymentHistory: true })

      await expect(service.getEmploymentEligibility(props())).resolves.toEqual({
        hasEmploymentHistory: true,
      })
      expect(getEligibility).toHaveBeenCalledWith(auth)
    })

    it('blocks the applicant without history', async () => {
      getEligibility.mockResolvedValue({ hasEmploymentHistory: false })

      const e = await expectTemplateApiError(
        service.getEmploymentEligibility(props()),
        400,
      )
      expect(errorReasonOf(e)).toEqual({
        title: errors.noHistoryTitle,
        summary: errors.noHistorySummary,
      })
    })
  })

  describe('getEmploymentHistoryPreview', () => {
    it('returns the history from the API, fetched as the applicant', async () => {
      await expect(
        service.getEmploymentHistoryPreview(props()),
      ).resolves.toEqual(preview)
      expect(getPreview).toHaveBeenCalledWith(auth)
    })
  })

  describe.each([
    [
      'eligibility',
      () => service.getEmploymentEligibility(props()),
      getEligibility,
    ],
    ['preview', () => service.getEmploymentHistoryPreview(props()), getPreview],
  ])('when the %s call fails', (operation, call, clientCall) => {
    it.each([401, 500])(
      'fails with 502 when the API answers %i',
      async (status) => {
        clientCall.mockRejectedValue(await apiError(status))

        const e = await expectTemplateApiError(call(), 502)
        expect(errorReasonOf(e)).toEqual({
          title: errors.unavailableTitle,
          summary: errors.unavailableSummary,
        })
      },
    )

    it('fails with 502 when the API sends an unusable answer', async () => {
      clientCall.mockRejectedValue(
        new EmploymentCertificateClientResultMissingError(operation, 'field'),
      )

      await expectTemplateApiError(call(), 502)
    })

    it.each([
      [
        'the client is not configured',
        () => new EmploymentCertificateClientNotConfiguredError('no base URL'),
      ],
      ['the call times out', timeoutError],
    ])('fails with 503 when %s', async (_name, buildError) => {
      clientCall.mockRejectedValue(buildError())

      await expectTemplateApiError(call(), 503)
    })

    it('logs only IDs and codes', async () => {
      clientCall.mockRejectedValue(await apiError(401))

      await call().catch(() => undefined)

      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0][1]).toEqual({
        operation,
        attempt: 1,
        status: 401,
        code: undefined,
        requestId: 'request-1',
        errorName: 'FetchError',
        errorMessage: undefined,
      })
      expect(everythingLogged()).not.toContain('free text')
      expect(everythingLogged()).not.toContain('test-token')
      expect(everythingLogged()).not.toContain(auth.nationalId)
    })
  })

  it('logs why the client could not be used', async () => {
    getPreview.mockRejectedValue(
      new EmploymentCertificateClientNotConfiguredError('no base URL'),
    )

    await service.getEmploymentHistoryPreview(props()).catch(() => undefined)

    expect(warn.mock.calls[0][1]).toMatchObject({
      operation: 'preview',
      errorName: 'EmploymentCertificateClientNotConfiguredError',
      errorMessage:
        'The employment certificate client is not configured: no base URL',
    })
  })

  describe('submitApplication', () => {
    const delivered = {
      caseId: 'case-1',
      deliveryStatus: 'sent_to_mailbox',
      documentId: 'document-1',
      manualProcessing: false,
    }

    it('sends the answers with the application ID as the idempotency key', async () => {
      submitRequest.mockResolvedValue(delivered)

      await service.submitApplication(props())

      expect(submitRequest).toHaveBeenCalledWith(auth, {
        idempotencyKey: applicationWith().id,
        previewVersion: 'v2:preview-1',
        institutionIds: ['inst-b', 'inst-c'],
        includeUnion: false,
      })
    })

    it('reuses the same key on every retry', async () => {
      submitRequest
        .mockRejectedValueOnce(await apiError(400))
        .mockResolvedValueOnce(delivered)

      await service.submitApplication(props()).catch(() => undefined)
      await service.submitApplication(props())

      const keys = submitRequest.mock.calls.map(
        ([, input]) => input.idempotencyKey,
      )
      expect(keys).toEqual([applicationWith().id, applicationWith().id])
    })

    it('sends the union choice and the trimmed comment', async () => {
      submitRequest.mockResolvedValue(delivered)

      await service.submitApplication(
        props(
          applicationWith({ includeUnion: ['yes'], comment: `  ${COMMENT}  ` }),
        ),
      )

      expect(submitRequest.mock.calls[0][1]).toMatchObject({
        includeUnion: true,
        comment: COMMENT,
      })
    })

    it('leaves a blank comment out', async () => {
      submitRequest.mockResolvedValue(delivered)

      await service.submitApplication(
        props(applicationWith({ comment: '   ' })),
      )

      expect(submitRequest.mock.calls[0][1]).not.toHaveProperty('comment')
    })

    it.each([
      ['no preview version', { previewVersion: undefined }],
      ['no ticked institution', { institutionIds: [] }],
    ])(
      'fails with 400 without calling the API when there is %s',
      async (_name, answers) => {
        await expectTemplateApiError(
          service.submitApplication(props(applicationWith(answers))),
          400,
        )
        expect(submitRequest).not.toHaveBeenCalled()
      },
    )

    it.each([
      [
        delivered,
        {
          caseId: 'case-1',
          deliveryStatus: DeliveryStatus.SENT_TO_MAILBOX,
        },
      ],
      [
        { ...delivered, caseId: 'case-2', deliveryStatus: 'processing' },
        {
          caseId: 'case-2',
          deliveryStatus: DeliveryStatus.PROCESSING,
        },
      ],
      [
        { ...delivered, caseId: 'case-3', deliveryStatus: 'closed' },
        {
          caseId: 'case-3',
          deliveryStatus: DeliveryStatus.CLOSED,
        },
      ],
      [
        { ...delivered, caseId: 'case-4', deliveryStatus: 'something_new' },
        {
          caseId: 'case-4',
          deliveryStatus: DeliveryStatus.PROCESSING,
        },
      ],
    ])('stores the case from %j without a ticket', async (answer, stored) => {
      submitRequest.mockResolvedValue(answer)

      await expect(service.submitApplication(props())).resolves.toEqual(stored)
      expect(createTicket).not.toHaveBeenCalled()
      expect(getPreview).not.toHaveBeenCalled()
    })

    it('logs the case without the comment', async () => {
      submitRequest.mockResolvedValue(delivered)

      await service.submitApplication(
        props(applicationWith({ comment: COMMENT })),
      )

      expect(info).toHaveBeenCalledWith('Employment certificate requested', {
        caseId: 'case-1',
        deliveryStatus: 'sent_to_mailbox',
        manualProcessing: false,
      })
      expect(everythingLogged()).not.toContain('Prófunarstofnun D')
      expect(everythingLogged()).not.toContain(FULL_NAME)
      expect(everythingLogged()).not.toContain(EMAIL)
      // The application controller adds the application ID to every line.
      expect(everythingLogged()).not.toContain(applicationWith().id)
    })

    it('fails with 409 when the history changed, so the applicant can check it again', async () => {
      submitRequest.mockRejectedValue(await apiError(409, 'preview_changed'))

      const e = await expectTemplateApiError(
        service.submitApplication(props()),
        409,
      )

      expect(errorReasonOf(e)).toEqual({
        title: errors.previewChangedTitle,
        summary: errors.previewChangedSummary,
      })
      expect(submitRequest).toHaveBeenCalledTimes(1)
      expect(createTicket).not.toHaveBeenCalled()
      expect(requestedLogs()).toHaveLength(0)
      expect(warn).not.toHaveBeenCalled()
      expect(error).not.toHaveBeenCalled()
    })

    it('fails with 502 and logs an error on a 409 without a code', async () => {
      submitRequest.mockRejectedValue(await apiError(409))

      const e = await expectTemplateApiError(
        service.submitApplication(props()),
        502,
      )

      expect(errorReasonOf(e)).toEqual({
        title: errors.submitFailedTitle,
        summary: errors.submitFailedSummary,
      })
      expect(error.mock.calls[0][1]).toMatchObject({
        operation: 'submit',
        status: 409,
        code: undefined,
        requestId: 'request-1',
      })
      expect(createTicket).not.toHaveBeenCalled()
    })

    it.each([400, 401, 404, 413])(
      'fails with 502 without a retry or a ticket when the API answers %i',
      async (status) => {
        submitRequest.mockRejectedValue(await apiError(status))

        await expectTemplateApiError(service.submitApplication(props()), 502)
        expect(warn.mock.calls[0][1]).toMatchObject({
          operation: 'submit',
          status,
        })
        expect(submitRequest).toHaveBeenCalledTimes(1)
        expect(createTicket).not.toHaveBeenCalled()
        expect(requestedLogs()).toHaveLength(0)
      },
    )

    it('fails with 503 without a ticket when the client is not configured', async () => {
      submitRequest.mockRejectedValue(
        new EmploymentCertificateClientNotConfiguredError('no base URL'),
      )

      const e = await expectTemplateApiError(
        service.submitApplication(props()),
        503,
      )
      expect(errorReasonOf(e)).toEqual({
        title: errors.submitFailedTitle,
        summary: errors.submitFailedSummary,
      })
      expect(submitRequest).toHaveBeenCalledTimes(1)
      expect(createTicket).not.toHaveBeenCalled()
    })

    it.each([
      ['a 503', async () => apiError(503)],
      ['no answer', async () => timeoutError()],
    ])('retries once with the same key after %s', async (_name, buildError) => {
      submitRequest
        .mockRejectedValueOnce(await buildError())
        .mockResolvedValueOnce(delivered)

      await expect(service.submitApplication(props())).resolves.toMatchObject({
        caseId: 'case-1',
      })

      const keys = submitRequest.mock.calls.map(
        ([, input]) => input.idempotencyKey,
      )
      expect(keys).toEqual([applicationWith().id, applicationWith().id])
      expect(createTicket).not.toHaveBeenCalled()
    })
  })

  describe('submitApplication tickets', () => {
    const manual = {
      caseId: 'case-1',
      deliveryStatus: 'processing',
      documentId: null,
      manualProcessing: true,
    }
    const withComment = () =>
      props(applicationWith({ includeUnion: ['yes'], comment: COMMENT }))
    const originalNodeEnv = process.env.NODE_ENV
    // Typed as read-only for the app, but tests may change it.
    const env = process.env as Record<string, string | undefined>

    afterEach(() => {
      env.NODE_ENV = originalNodeEnv
    })

    it('creates a ticket with the case after the API when staff handle the request', async () => {
      submitRequest.mockResolvedValue(manual)

      await expect(service.submitApplication(withComment())).resolves.toEqual({
        caseId: 'case-1',
        deliveryStatus: DeliveryStatus.PROCESSING,
      })

      expect(createTicket).toHaveBeenCalledWith({
        reason: 'manualProcessing',
        caseId: 'case-1',
        applicationId: applicationWith().id,
        applicant: {
          name: FULL_NAME,
          nationalId: auth.nationalId,
          email: EMAIL,
        },
        institutions: [
          { id: 'inst-b', name: 'Prófunarstofnun B' },
          { id: 'inst-c', name: 'Prófunarstofnun C' },
        ],
        includeUnion: true,
        comment: COMMENT,
      })
      expect(submitRequest.mock.invocationCallOrder[0]).toBeLessThan(
        createTicket.mock.invocationCallOrder[0],
      )
    })

    it('never stores manualProcessing or its ticket, but logs them', async () => {
      submitRequest.mockResolvedValue(manual)

      const result = await service.submitApplication(props())

      expect(result).not.toHaveProperty('manualProcessing')
      expect(result).not.toHaveProperty('ticketId')
      expect(requestedLogs()[0][1]).toEqual({
        caseId: 'case-1',
        ticketId: 'ticket-1',
        deliveryStatus: DeliveryStatus.PROCESSING,
        manualProcessing: true,
      })
    })

    it('creates a ticket without a comment when staff handle the request', async () => {
      submitRequest.mockResolvedValue(manual)

      await service.submitApplication(props())

      expect(createTicket.mock.calls[0][0]).not.toHaveProperty('comment')
      expect(createTicket.mock.calls[0][0].reason).toBe('manualProcessing')
    })

    it('leaves the email out when the profile has none', async () => {
      submitRequest.mockResolvedValue(manual)
      const application = applicationWith({ comment: COMMENT })
      application.externalData = {
        nationalRegistry: application.externalData.nationalRegistry,
      }

      await service.submitApplication(props(application))

      expect(createTicket.mock.calls[0][0].applicant).toEqual({
        name: FULL_NAME,
        nationalId: auth.nationalId,
      })
    })

    it("lists only the institutions' IDs when the history can't be fetched again", async () => {
      submitRequest.mockResolvedValue(manual)
      getPreview.mockRejectedValue(timeoutError())

      await expect(
        service.submitApplication(withComment()),
      ).resolves.toMatchObject({ caseId: 'case-1' })
      expect(createTicket.mock.calls[0][0].institutions).toEqual([
        { id: 'inst-b' },
        { id: 'inst-c' },
      ])
      expect(getPreview).toHaveBeenCalledTimes(1)
    })

    it('tries the ticket once more after a 5xx or no answer', async () => {
      submitRequest.mockResolvedValue(manual)
      createTicket
        .mockRejectedValueOnce(new TicketCreateError(true, 502))
        .mockResolvedValueOnce({ ticketId: 'ticket-2' })

      await expect(
        service.submitApplication(withComment()),
      ).resolves.toMatchObject({ caseId: 'case-1' })
      expect(requestedLogs()[0][1]).toMatchObject({ ticketId: 'ticket-2' })
      expect(createTicket).toHaveBeenCalledTimes(2)
      expect(createTicket.mock.calls[0][0]).toEqual(
        createTicket.mock.calls[1][0],
      )
    })

    it('fails with 502 when both ticket attempts fail, so the applicant can retry', async () => {
      submitRequest.mockResolvedValue(manual)
      createTicket.mockRejectedValue(
        new TicketCreateError(true, 502, 'Zendesk ticket creation failed'),
      )

      const e = await expectTemplateApiError(
        service.submitApplication(withComment()),
        502,
      )

      expect(errorReasonOf(e)).toEqual({
        title: errors.submitFailedTitle,
        summary: errors.submitFailedSummary,
      })
      expect(createTicket).toHaveBeenCalledTimes(2)
      expect(requestedLogs()).toHaveLength(0)
      expect(error).toHaveBeenCalledWith(
        'Employment certificate ticket failed',
        {
          reason: 'manualProcessing',
          caseId: 'case-1',
          attempt: 2,
          errorName: 'TicketCreateError',
          status: 502,
          error: 'Zendesk ticket creation failed',
        },
      )
    })

    it('does not retry a ticket the gateway refused', async () => {
      submitRequest.mockResolvedValue(manual)
      createTicket.mockRejectedValue(new TicketCreateError(false, 422))

      await expectTemplateApiError(
        service.submitApplication(withComment()),
        502,
      )
      expect(createTicket).toHaveBeenCalledTimes(1)
    })

    it.each([
      [
        'a 500',
        async () => apiError(500),
        { status: 500, requestId: 'request-1' },
        1,
      ],
      ['no answer', async () => timeoutError(), {}, 0],
      [
        'an answer without the case',
        async () =>
          new EmploymentCertificateClientResultMissingError(
            'submitRequest',
            'caseId',
          ),
        { unusableAnswer: true },
        1,
      ],
      [
        'an answer that is not JSON',
        async () => new SyntaxError('Unexpected token < in JSON'),
        { unusableAnswer: true },
        1,
      ],
    ])(
      'creates a ticket with the error when the API fails twice with %s',
      async (_name, buildError, apiErrorDetails, previewCalls) => {
        submitRequest.mockRejectedValue(await buildError())

        await expect(service.submitApplication(withComment())).resolves.toEqual(
          { ticketId: 'ticket-1', deliveryStatus: DeliveryStatus.PROCESSING },
        )

        expect(submitRequest).toHaveBeenCalledTimes(2)
        expect(createTicket.mock.calls[0][0]).toMatchObject({
          reason: 'apiFailed',
          applicationId: applicationWith().id,
          apiError: apiErrorDetails,
          includeUnion: true,
          comment: COMMENT,
        })
        expect(createTicket.mock.calls[0][0]).not.toHaveProperty('caseId')
        // Without an answer the API is likely down: the ticket lists IDs only.
        expect(getPreview).toHaveBeenCalledTimes(previewCalls)
        expect(requestedLogs()[0][1]).toEqual({
          ticketId: 'ticket-1',
          deliveryStatus: DeliveryStatus.PROCESSING,
        })
      },
    )

    it("never logs the text of an answer that isn't JSON", async () => {
      submitRequest.mockRejectedValue(
        new SyntaxError('Unexpected token < in "<html>Gervimaður"'),
      )

      await service.submitApplication(props())

      expect(everythingLogged()).not.toContain('Gervimaður')
    })

    describe('within the time budget', () => {
      let now = 0
      const hangFor = (ms: number) => async () => {
        now += ms
        throw timeoutError()
      }

      beforeEach(() => {
        now = 0
        jest.spyOn(Date, 'now').mockImplementation(() => now)
      })

      afterEach(() => {
        jest.restoreAllMocks()
      })

      it('retries a hanging API, then sends the ticket without fetching the history', async () => {
        submitRequest.mockImplementation(hangFor(20000))

        await expect(service.submitApplication(props())).resolves.toEqual({
          ticketId: 'ticket-1',
          deliveryStatus: DeliveryStatus.PROCESSING,
        })
        expect(submitRequest).toHaveBeenCalledTimes(2)
        expect(getPreview).not.toHaveBeenCalled()
      })

      it('skips the ticket retry when it could not finish in time', async () => {
        submitRequest.mockImplementation(hangFor(20000))
        createTicket.mockImplementation(async () => {
          now += 10000
          throw new TicketCreateError(true)
        })

        await expectTemplateApiError(service.submitApplication(props()), 502)
        expect(createTicket).toHaveBeenCalledTimes(1)
      })

      it('skips the API retry when no time would be left for a ticket', async () => {
        submitRequest.mockImplementation(hangFor(25000))

        await expect(service.submitApplication(props())).resolves.toMatchObject(
          { ticketId: 'ticket-1' },
        )
        expect(submitRequest).toHaveBeenCalledTimes(1)
      })

      it('skips the history for the ticket when time is short', async () => {
        submitRequest.mockImplementation(async () => {
          now += 25000
          return manual
        })

        await service.submitApplication(withComment())

        expect(getPreview).not.toHaveBeenCalled()
        expect(createTicket.mock.calls[0][0].institutions).toEqual([
          { id: 'inst-b' },
          { id: 'inst-c' },
        ])
      })
    })

    it('creates a ticket after an API failure also without a comment', async () => {
      submitRequest.mockRejectedValue(await apiError(502))

      await expect(service.submitApplication(props())).resolves.toEqual({
        ticketId: 'ticket-1',
        deliveryStatus: DeliveryStatus.PROCESSING,
      })
      expect(createTicket.mock.calls[0][0]).not.toHaveProperty('comment')
    })

    it('fails with 502 when the API and then the ticket fail', async () => {
      submitRequest.mockRejectedValue(await apiError(500))
      createTicket.mockRejectedValue(new TicketCreateError(true))

      await expectTemplateApiError(service.submitApplication(props()), 502)
      expect(requestedLogs()).toHaveLength(0)
    })

    it('skips the ticket in a local run when no sender is configured', async () => {
      env.NODE_ENV = 'development'
      submitRequest.mockResolvedValue(manual)
      createTicket.mockRejectedValue(new TicketSenderNotConfiguredError())

      await expect(service.submitApplication(withComment())).resolves.toEqual({
        caseId: 'case-1',
        deliveryStatus: DeliveryStatus.PROCESSING,
      })
      expect(createTicket).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(
        'Employment certificate ticket skipped: no sender is configured',
        expect.objectContaining({ reason: 'manualProcessing', attempt: 1 }),
      )
    })

    it('keeps the submit error in a local run without a sender when the API failed', async () => {
      env.NODE_ENV = 'development'
      submitRequest.mockRejectedValue(timeoutError())
      createTicket.mockRejectedValue(new TicketSenderNotConfiguredError())

      await expectTemplateApiError(service.submitApplication(props()), 503)
    })

    it('fails with 503 when no sender is configured in a deployed environment', async () => {
      env.NODE_ENV = 'production'
      submitRequest.mockResolvedValue(manual)
      createTicket.mockRejectedValue(new TicketSenderNotConfiguredError())

      await expectTemplateApiError(
        service.submitApplication(withComment()),
        503,
      )
      expect(createTicket).toHaveBeenCalledTimes(1)
    })

    it('logs no ticket content', async () => {
      submitRequest.mockRejectedValue(await apiError(500))
      createTicket.mockRejectedValue(new TicketCreateError(true, 500))

      await service.submitApplication(withComment()).catch(() => undefined)

      expect(everythingLogged()).not.toContain('Prófunarstofnun')
      expect(everythingLogged()).not.toContain(FULL_NAME)
      expect(everythingLogged()).not.toContain(EMAIL)
      expect(everythingLogged()).not.toContain(auth.nationalId)
    })
  })
})
