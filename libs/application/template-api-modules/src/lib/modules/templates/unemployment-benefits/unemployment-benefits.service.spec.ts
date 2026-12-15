import { Test, TestingModule } from '@nestjs/testing'

import {
  errorMsgs,
  States,
} from '@island.is/application/templates/unemployment-benefits'
import { createApplication } from '@island.is/application/testing'
import { VmstUnemploymentClientService } from '@island.is/clients/vmst-unemployment'
import { logger, LOGGER_PROVIDER } from '@island.is/logging'
import { S3Service } from '@island.is/nest/aws'
import { TemplateApiError } from '@island.is/nest/problem'
import { createCurrentUser } from '@island.is/testing/fixtures'

import { sharedModuleConfig } from '../../shared'
import { UnemploymentBenefitsService } from './unemployment-benefits.service'

describe('UnemploymentBenefitsService', () => {
  let service: UnemploymentBenefitsService
  let getEmptyApplication: jest.Mock
  let createSameMonthApplicationNotification: jest.Mock
  let resolveApplicant: jest.Mock

  beforeEach(async () => {
    getEmptyApplication = jest.fn()
    resolveApplicant = jest.fn().mockResolvedValue({ applicantId: 'abc' })
    createSameMonthApplicationNotification = jest
      .fn()
      .mockResolvedValue({ success: true })

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnemploymentBenefitsService,
        { provide: LOGGER_PROVIDER, useValue: logger },
        { provide: S3Service, useValue: {} },
        { provide: sharedModuleConfig.KEY, useValue: {} },
        {
          provide: VmstUnemploymentClientService,
          useValue: {
            getEmptyApplication,
            resolveApplicant,
            createSameMonthApplicationNotification,
          },
        },
      ],
    }).compile()

    service = module.get<UnemploymentBenefitsService>(
      UnemploymentBenefitsService,
    )
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('getEmptyApplication', () => {
    const run = () =>
      service.getEmptyApplication({
        auth: createCurrentUser(),
        application: createApplication(),
        currentUserLocale: 'is',
      } as Parameters<typeof service.getEmptyApplication>[0])

    it('saves the same-month flag', async () => {
      getEmptyApplication.mockResolvedValue({
        canApply: true,
        unemploymentApplication: {},
        hasApplicationInLast4Weeks: true,
      })

      const result = await run()

      expect(result.hasApplicationInLast4Weeks).toBe(true)
    })

    it('treats a missing flag as false', async () => {
      getEmptyApplication.mockResolvedValue({
        canApply: true,
        unemploymentApplication: {},
      })

      const result = await run()

      expect(result.hasApplicationInLast4Weeks).toBe(false)
    })

    it('still stops applicants VMST says cannot apply', async () => {
      getEmptyApplication.mockResolvedValue({ canApply: false })

      const error = await run().catch((e: unknown) => e)

      expect(error).toBeInstanceOf(TemplateApiError)
      expect(error).toMatchObject({
        problem: {
          status: 400,
          errorReason: { title: errorMsgs.cannotApplyErrorTitle },
        },
      })
    })
  })

  describe('sendSameMonthNotification', () => {
    const makeApplication = (data: Record<string, unknown>) =>
      createApplication({
        state: States.SAME_MONTH_CONFIRMED,
        externalData: {
          unemploymentApplication: {
            data,
            date: new Date(),
            status: 'success',
          },
        },
      })

    const run = (application: ReturnType<typeof makeApplication>) =>
      service.sendSameMonthNotification({
        auth: createCurrentUser(),
        application,
        currentUserLocale: 'is',
      } as Parameters<typeof service.sendSameMonthNotification>[0])

    const flagged = { hasApplicationInLast4Weeks: true }

    const sameMonthError = {
      problem: {
        status: 400,
        errorReason: { title: errorMsgs.sameMonthNotificationErrorTitle },
      },
    }

    it('sends the notification once with the resolved applicant id', async () => {
      await expect(run(makeApplication(flagged))).resolves.toBeUndefined()

      expect(resolveApplicant).toHaveBeenCalledTimes(1)
      expect(createSameMonthApplicationNotification).toHaveBeenCalledTimes(1)
      expect(createSameMonthApplicationNotification).toHaveBeenCalledWith('abc')
    })

    it('refuses without calling VMST when the applicant is not flagged', async () => {
      const application = makeApplication({ hasApplicationInLast4Weeks: false })
      const errorSpy = jest.spyOn(logger, 'error')

      const error = await run(application).catch((e: unknown) => e)

      expect(error).toBeInstanceOf(TemplateApiError)
      expect(error).toMatchObject(sameMonthError)
      expect(resolveApplicant).not.toHaveBeenCalled()
      expect(createSameMonthApplicationNotification).not.toHaveBeenCalled()
      expect(errorSpy).toHaveBeenCalledTimes(1)
      expect(errorSpy).toHaveBeenCalledWith(
        '[VMST-Unemployment]: Same-month notification refused, applicant not flagged',
        { applicationId: application.id },
      )
    })

    it('fails with a user-facing error when the applicant cannot be resolved', async () => {
      resolveApplicant.mockRejectedValue(
        new Error('Failed to fetch applicant Id'),
      )
      const application = makeApplication(flagged)
      const errorSpy = jest.spyOn(logger, 'error')

      const error = await run(application).catch((e: unknown) => e)

      expect(error).toBeInstanceOf(TemplateApiError)
      expect(error).toMatchObject(sameMonthError)
      expect(createSameMonthApplicationNotification).not.toHaveBeenCalled()
      expect(errorSpy).toHaveBeenCalledTimes(1)
      expect(errorSpy).toHaveBeenCalledWith(
        '[VMST-Unemployment]: Same-month notification failed to resolve applicant',
        expect.objectContaining({
          applicationId: application.id,
          message: 'Failed to fetch applicant Id',
        }),
      )
    })

    it('fails with a user-facing error when VMST rejects the call', async () => {
      createSameMonthApplicationNotification.mockRejectedValue(
        new Error('network'),
      )
      const errorSpy = jest.spyOn(logger, 'error')

      const error = await run(makeApplication(flagged)).catch((e: unknown) => e)

      expect(error).toBeInstanceOf(TemplateApiError)
      expect(error).toMatchObject(sameMonthError)
      expect(errorSpy).toHaveBeenCalledWith(
        '[VMST-Unemployment]: Same-month notification request failed',
        expect.objectContaining({ applicationId: expect.any(String) }),
      )
    })

    it('fails with a user-facing error when VMST returns success: false', async () => {
      createSameMonthApplicationNotification.mockResolvedValue({
        success: false,
        errorMessage: 'error',
      })
      const application = makeApplication(flagged)
      const errorSpy = jest.spyOn(logger, 'error')

      const error = await run(application).catch((e: unknown) => e)

      expect(error).toBeInstanceOf(TemplateApiError)
      expect(error).toMatchObject(sameMonthError)
      expect(errorSpy).toHaveBeenCalledTimes(1)
      expect(errorSpy).toHaveBeenCalledWith(
        '[VMST-Unemployment]: Same-month notification returned success: false',
        { applicationId: application.id, errorMessage: 'error' },
      )
    })

    it('refuses without calling VMST outside the same-month confirmed state', async () => {
      const application = createApplication({
        state: States.DRAFT,
        externalData: makeApplication(flagged).externalData,
      })
      const errorSpy = jest.spyOn(logger, 'error')

      const error = await run(application).catch((e: unknown) => e)

      expect(error).toBeInstanceOf(TemplateApiError)
      expect(error).toMatchObject(sameMonthError)
      expect(createSameMonthApplicationNotification).not.toHaveBeenCalled()
      expect(errorSpy).toHaveBeenCalledWith(
        '[VMST-Unemployment]: Same-month notification refused, application not in the same-month confirmed state',
        { applicationId: application.id, state: States.DRAFT },
      )
    })
  })
})
