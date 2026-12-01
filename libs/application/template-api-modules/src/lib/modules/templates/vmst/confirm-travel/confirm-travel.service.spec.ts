import { Response } from 'node-fetch'
import type { Logger } from '@island.is/logging'
import { FetchError } from '@island.is/clients/middlewares'
import type { VmstUnemploymentClientService } from '@island.is/clients/vmst-unemployment'
import { TemplateApiError } from '@island.is/nest/problem'
import { errorMsgs } from '@island.is/application/templates/vmst/confirm-travel'
import { createCurrentUser } from '@island.is/testing/fixtures'
import { ConfirmTravelService } from './confirm-travel.service'
import type { TemplateApiModuleActionProps } from '../../../../types'

jest.mock('@island.is/clients/vmst-unemployment', () => ({
  VmstUnemploymentClientService: jest.fn(),
}))

const buildFetchError = (status: number, body: unknown) =>
  FetchError.build(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
    true,
  )

describe('ConfirmTravelService.submitApplication', () => {
  const submitTravelConfirmation = jest.fn()
  const logger = {
    warn: jest.fn(),
    error: jest.fn(),
  } as unknown as Logger
  const service = new ConfirmTravelService(logger, {
    submitTravelConfirmation,
  } as unknown as VmstUnemploymentClientService)

  const props = {
    auth: createCurrentUser(),
    application: {
      answers: { date: { from: '2026-12-03', to: '2026-12-17' } },
    },
  } as unknown as TemplateApiModuleActionProps

  const submitAndCatch = async () => {
    try {
      await service.submitApplication(props)
    } catch (e) {
      return e
    }
    throw new Error('Expected submitApplication to throw')
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('sends the travel period to VMST', async () => {
    submitTravelConfirmation.mockResolvedValueOnce(undefined)

    await expect(service.submitApplication(props)).resolves.toBe(true)
    expect(submitTravelConfirmation).toHaveBeenCalledWith(props.auth, {
      dateFrom: new Date('2026-12-03'),
      dateTo: new Date('2026-12-17'),
    })
  })

  it('points the user to VMST when the period overlaps an existing one', async () => {
    submitTravelConfirmation.mockRejectedValueOnce(
      await buildFetchError(409, {
        code: 'OVERLAPPING_PERIOD',
        message: 'Tímabil mega ekki skarast',
      }),
    )

    const error = await submitAndCatch()

    expect(error).toBeInstanceOf(TemplateApiError)
    expect((error as TemplateApiError).problem).toMatchObject({
      status: 400,
      errorReason: {
        title: errorMsgs.overlappingPeriodTitle,
        summary: errorMsgs.overlappingPeriodSummary,
      },
    })
    expect(logger.warn).toHaveBeenCalledWith(expect.any(String), {
      status: 409,
      code: 'OVERLAPPING_PERIOD',
    })
    expect(logger.error).not.toHaveBeenCalled()
  })

  it('keeps the generic submit error for other VMST failures', async () => {
    submitTravelConfirmation.mockRejectedValueOnce(
      await buildFetchError(500, { message: 'Internal error' }),
    )

    const error = await submitAndCatch()

    expect(error).toBeInstanceOf(TemplateApiError)
    expect((error as TemplateApiError).problem).toMatchObject({
      status: 500,
      errorReason: { title: errorMsgs.submitError, summary: '' },
    })
    expect(logger.error).toHaveBeenCalledWith(expect.any(String), {
      status: 500,
      code: undefined,
    })
  })

  it('keeps the generic submit error for non-HTTP failures', async () => {
    submitTravelConfirmation.mockRejectedValueOnce(new Error('Network down'))

    const error = await submitAndCatch()

    expect((error as TemplateApiError).problem).toMatchObject({
      status: 500,
      errorReason: { title: errorMsgs.submitError, summary: '' },
    })
  })
})
