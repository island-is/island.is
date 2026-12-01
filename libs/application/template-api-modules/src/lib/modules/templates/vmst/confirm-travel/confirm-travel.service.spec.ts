import { Response } from 'node-fetch'
import type { Logger } from '@island.is/logging'
import { FetchError } from '@island.is/clients/middlewares'
import type { VmstUnemploymentClientService } from '@island.is/clients/vmst-unemployment'
import { TemplateApiError } from '@island.is/nest/problem'
import { errorMsgs } from '@island.is/application/templates/vmst/confirm-travel'
import {
  coreErrorMessages,
  getErrorReasonIfPresent,
} from '@island.is/application/core'
import type { TemplateApiErrorProblem } from '@island.is/shared/problem'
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

  it('shows the generic submit error for other VMST failures', async () => {
    submitTravelConfirmation.mockRejectedValueOnce(
      await buildFetchError(500, { message: 'Internal error' }),
    )

    const error = await submitAndCatch()

    expect(error).toBeInstanceOf(TemplateApiError)
    expect((error as TemplateApiError).problem).toMatchObject({
      status: 500,
      errorReason: errorMsgs.submitError,
    })
    expect(logger.error).toHaveBeenCalledWith(expect.any(String), {
      status: 500,
      code: undefined,
    })
  })

  it('shows the generic submit error for non-HTTP failures', async () => {
    submitTravelConfirmation.mockRejectedValueOnce(new Error('Network down'))

    const error = await submitAndCatch()

    expect(error).toBeInstanceOf(TemplateApiError)
    expect((error as TemplateApiError).problem).toMatchObject({
      status: 500,
      errorReason: errorMsgs.submitError,
    })
    expect(logger.error).toHaveBeenCalledWith(expect.any(String), {
      message: 'Network down',
    })
  })

  // getErrorReasonIfPresent is what the application system (and the client
  // toast) use to turn the thrown reason into the title and summary the user
  // sees. Anything it can't parse is replaced by the core data-fetch error.
  describe('what the user sees', () => {
    const userFacingReason = async (rejection: unknown) => {
      submitTravelConfirmation.mockRejectedValueOnce(rejection)
      const error = (await submitAndCatch()) as TemplateApiError
      const problem = error.problem as TemplateApiErrorProblem
      return getErrorReasonIfPresent(problem.errorReason)
    }

    const coreFallback = {
      title: coreErrorMessages.errorDataProvider,
      summary: coreErrorMessages.failedDataProvider,
    }

    it('shows submitError, not the core fallback, for other failures', async () => {
      const reason = await userFacingReason(
        await buildFetchError(500, { message: 'Internal error' }),
      )

      expect(reason).toEqual({
        title: coreErrorMessages.failedDataProviderSubmit,
        summary: errorMsgs.submitError,
      })
      expect(reason).not.toEqual(coreFallback)
    })

    it('shows the overlap message, not the core fallback, for overlaps', async () => {
      const reason = await userFacingReason(
        await buildFetchError(409, {
          code: 'OVERLAPPING_PERIOD',
          message: 'Tímabil mega ekki skarast',
        }),
      )

      expect(reason).toEqual({
        title: errorMsgs.overlappingPeriodTitle,
        summary: errorMsgs.overlappingPeriodSummary,
      })
    })
  })
})
