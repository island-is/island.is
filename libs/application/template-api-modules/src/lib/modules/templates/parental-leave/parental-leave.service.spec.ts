import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import get from 'lodash/get'
import set from 'lodash/set'
import addDays from 'date-fns/addDays'

import {
  ApplicationWithAttachments as Application,
  ApplicationStatus,
  ApplicationTypes,
} from '@island.is/application/types'
import { logger, LOGGER_PROVIDER } from '@island.is/logging'
import {
  ParentalLeaveApi,
  ApplicationInformationApi,
  ParentalLeaveGetPeriodLengthRequest,
  ParentalLeaveGetPeriodEndDateRequest,
  PeriodLengthResponse,
  PeriodEndDateResponse,
  Configuration,
} from '@island.is/clients/vmst'
import {
  Period,
  calculatePeriodLength,
  PARENTAL_LEAVE,
  PARENTAL_GRANT,
  SINGLE,
  errorMessages,
  vmstFieldLabels,
} from '@island.is/application/templates/parental-leave'
import { EmailService } from '@island.is/email-service'

import { SharedTemplateApiService } from '../../shared'
import { TemplateApiModuleActionProps } from '../../../types'
import { ParentalLeaveService } from './parental-leave.service'
import { SmsService } from '@island.is/nova-sms'
import { ChildrenService } from './children/children.service'
import { PaymentService } from '@island.is/application/api/payment'
import { sharedModuleConfig } from '../../shared/shared.config'
import { ApplicationService } from '@island.is/application/api/core'
import { S3Service } from '@island.is/nest/aws'
import { coreErrorMessages, NO, YES } from '@island.is/application/core'
import { NationalRegistryV3Service } from '../../shared/api/national-registry-v3/national-registry-v3.service'
import {
  ApplicationApiAction,
  TemplateAPIService,
} from '../../template-api.service'
import { TemplateApiError } from '@island.is/nest/problem'
import { IntlService } from '@island.is/cms-translations'
import { createIntl } from 'react-intl'
import type { Locale } from '@island.is/shared/types'

const nationalId = '1234564321'
const useIntl = jest.fn(async (_namespaces: string[], locale: Locale) =>
  createIntl({
    locale,
    defaultLocale: 'is',
    messages:
      locale === 'en'
        ? {
            [errorMessages.vmstFieldValidation.id]: 'Please review: {fields}',
            [vmstFieldLabels.UNION.id]: 'Union.',
            [vmstFieldLabels.EMPLOYER_EMAIL.id]: 'Employer email.',
            [errorMessages.vmstUnknownFields.id]: 'Review other details too.',
          }
        : {},
  }),
)
let id = 0

const sendMail = () => ({
  messageId: 'some id',
})

const sendSms = () => ({
  message: 'some message',
})

class MockEmailService {
  getTransport() {
    return { sendMail }
  }

  sendEmail() {
    return sendMail()
  }
}

class MockSmsService {
  sendSms() {
    return sendSms()
  }
}

const createApplication = (): Application => ({
  answers: {
    applicant: {
      email: 'applicant@applicant.test',
      phoneNumber: '8888888',
    },
    employer: {
      email: 'employer@employer.test',
    },
    payments: {
      bank: '011126111111',
      pensionFund: 'x',
      union: 'y',
    },
    usePrivatePensionFund: 'no',
    periods: [
      {
        ratio: '100',
        useLength: 'no',
        endDate: '2022-01-01',
        startDate: '2021-05-17',
      },
    ],
    employerNationalRegistryId: '1111111119',
    requestRights: {
      requestDays: '45',
      isRequestingRights: 'yes',
    },
    selectedChild: '0',
  },
  applicant: nationalId,
  assignees: [],
  applicantActors: [],
  attachments: {},
  created: new Date(),
  modified: new Date(),
  externalData: {
    children: {
      data: {
        children: [
          {
            hasRights: true,
            remainingDays: 180,
            transferredDays: 45,
            parentalRelation: 'primary',
            expectedDateOfBirth: '2021-05-17',
          },
        ],
        existingApplications: [],
      },
      date: new Date('2021-06-10T11:31:02.641Z'),
      status: 'success',
    },
  },
  id: (id++).toString(),
  state: '',
  typeId: ApplicationTypes.PARENTAL_LEAVE,
  name: '',
  status: ApplicationStatus.IN_PROGRESS,
})

describe('ParentalLeaveService', () => {
  let parentalLeaveService: ParentalLeaveService
  let sharedService: SharedTemplateApiService
  let applicationGetApplicationInformation: jest.Mock
  let parentalLeaveApi: ParentalLeaveApi

  beforeEach(async () => {
    applicationGetApplicationInformation = jest.fn(() => Promise.reject())

    const module = await Test.createTestingModule({
      providers: [
        ParentalLeaveService,
        {
          provide: PaymentService,
          useValue: {}, //not used
        },
        {
          provide: ChildrenService,
          useValue: {},
        },
        {
          provide: NationalRegistryV3Service,
          useValue: {},
        },
        {
          provide: LOGGER_PROVIDER,
          useValue: logger,
        },
        {
          provide: ApplicationInformationApi,
          useClass: jest.fn(() => ({
            applicationGetApplicationInformation,
          })),
        },
        {
          provide: ParentalLeaveApi,
          useClass: jest.fn(() => ({
            parentalLeaveSetParentalLeave: () =>
              Promise.resolve({
                id: '1337',
              }),
            parentalLeaveGetPeriodLength: ({
              startDate,
              endDate,
              percentage,
            }: ParentalLeaveGetPeriodLengthRequest): Promise<PeriodLengthResponse> =>
              Promise.resolve({
                periodLength:
                  startDate && endDate
                    ? calculatePeriodLength(
                        startDate,
                        endDate,
                        Number(percentage) / 100,
                      )
                    : 0,
              }),
            parentalLeaveGetPeriodEndDate: ({
              startDate,
              percentage,
              length,
            }: ParentalLeaveGetPeriodEndDateRequest): Promise<PeriodEndDateResponse> => {
              if (!startDate) {
                throw new Error(
                  'parentalLeaveGetPeriodEndDate: missing start date',
                )
              }

              const ratio = Number(percentage) / 100
              const goalLength = Number(length)
              let calculatedLength = 0
              let currentDate = startDate

              while (calculatedLength <= goalLength) {
                const nextDate = addDays(currentDate, 1)
                calculatedLength = calculatePeriodLength(
                  startDate,
                  nextDate,
                  ratio,
                )

                if (calculatedLength <= goalLength) {
                  currentDate = nextDate
                }
              }

              return Promise.resolve({
                periodEndDate: currentDate,
              })
            },
          })),
        },
        {
          provide: ConfigService,
          useValue: {},
        },
        {
          provide: EmailService,
          useClass: MockEmailService,
        },
        {
          provide: SmsService,
          useClass: MockSmsService,
        },
        {
          provide: sharedModuleConfig.KEY,
          useValue: {},
        },
        {
          provide: ApplicationService,
          useValue: {},
        },
        {
          provide: S3Service,
          useValue: {},
        },
        {
          provide: IntlService,
          useValue: { useIntl },
        },
        SharedTemplateApiService,
      ],
    }).compile()

    parentalLeaveService = module.get(ParentalLeaveService)
    sharedService = module.get(SharedTemplateApiService)
    parentalLeaveApi = module.get(ParentalLeaveApi)
  })

  describe.each(['validateApplication', 'sendApplication'] as const)(
    '%s validation error delivery',
    (actionName) => {
      const validationBody = {
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'One or more validation errors occurred.',
        status: 400,
        traceId: 'local-reproduction',
        errors: {
          Periods: ['The Periods field is required.'],
          Employers: ['The Employers field is required.'],
          RightsCode: ['The RightsCode field is required.'],
          PaymentInfo: ['The PaymentInfo field is required.'],
        },
      }
      const businessValidationBody = {
        status: 'Móðir þarf að stofna umsókn fyrst',
        id: null,
      }
      const fieldValidationReason =
        'Vinsamlegast yfirfarðu eftirfarandi upplýsingar: Greiðsluupplýsingar. Orlofstímabil. Upplýsingar um vinnuveitendur. Einnig þarf að yfirfara aðrar upplýsingar í umsókninni. Ef ekki er ljóst hvað þarf að leiðrétta skaltu hafa samband við Vinnumálastofnun.'

      const performAction = () => {
        const templateApiService = new TemplateAPIService(logger, [
          parentalLeaveService,
        ])
        const handleError = jest.spyOn(templateApiService, 'handleError')
        const action: ApplicationApiAction = {
          templateId: ApplicationTypes.PARENTAL_LEAVE,
          actionId: actionName,
          action: actionName,
          props: {
            application: createApplication(),
          } as TemplateApiModuleActionProps,
        }

        return { templateApiService, handleError, action }
      }

      beforeEach(() => {
        jest.spyOn(parentalLeaveService, 'getAttachments').mockResolvedValue([])
        jest
          .spyOn(parentalLeaveService, 'preparePeriodsAndRightsDTO')
          .mockResolvedValue({ periodsDTO: [], rightsDTO: [] })
      })

      it('preserves successful validation and submission', async () => {
        const { templateApiService, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(result).toEqual({
          success: true,
          response:
            actionName === 'sendApplication' ? { id: '1337' } : undefined,
        })
      })

      it('preserves an existing TemplateApiError', async () => {
        const error = new TemplateApiError(errorMessages.vmstValidation, 400)
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue(error)
        const { templateApiService, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(result).toEqual({ success: false, error })
      })

      it.each([
        {
          status: 400,
          body: validationBody,
          contentType: 'application/problem+json; charset=utf-8',
        },
        {
          status: 422,
          body: { ...validationBody, status: 422 },
          contentType: 'application/problem+json; charset=utf-8',
        },
        {
          status: 500,
          body: businessValidationBody,
          contentType: 'application/json; charset=utf-8',
        },
      ])(
        'delivers a localized validation error for an upstream HTTP $status',
        async ({ status, body, contentType }) => {
          const response = new Response(JSON.stringify(body), {
            status,
            headers: {
              'Content-Type': contentType,
            },
          })
          const fetchApi = jest.fn().mockResolvedValue(response)
          const api = new ParentalLeaveApi(
            new Configuration({
              basePath: 'https://vmst.invalid',
              fetchApi,
            }),
          )
          jest
            .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
            .mockImplementation((request) =>
              api.parentalLeaveSetParentalLeave(request),
            )
          const { templateApiService, handleError, action } = performAction()

          const result = await templateApiService.performAction(action)

          expect(fetchApi).toHaveBeenCalledTimes(1)
          const [url, init] = fetchApi.mock.calls[0]
          expect(url).toBe(
            `https://vmst.invalid/users/${action.props.application.applicant}/parental-leaves`,
          )
          expect(init.method).toBe('POST')
          expect(JSON.parse(init.body).testData).toBe(
            actionName === 'validateApplication' ? 'true' : 'false',
          )
          expect(handleError).toHaveBeenCalledWith(
            action,
            expect.any(TemplateApiError),
          )
          expect(result).toMatchObject({
            success: false,
            error: {
              problem: {
                status: 400,
                errorReason:
                  status === 500
                    ? errorMessages.vmstPrimaryParentRequired
                    : fieldValidationReason,
              },
            },
          })
          expect(response.bodyUsed).toBe(false)
          expect(await response.json()).toEqual(body)
        },
      )

      it('delivers a localized decoded business rejection', async () => {
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue(businessValidationBody)
        const { templateApiService, handleError, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(handleError).toHaveBeenCalledWith(
          action,
          expect.any(TemplateApiError),
        )
        expect(result).toMatchObject({
          success: false,
          error: {
            problem: {
              status: 400,
              errorReason: errorMessages.vmstPrimaryParentRequired,
            },
          },
        })
      })

      it('delivers a safe message for decoded field validation without leaking upstream text', async () => {
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue(validationBody)
        const { templateApiService, handleError, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(handleError).toHaveBeenCalledWith(
          action,
          expect.any(TemplateApiError),
        )
        expect(result).toMatchObject({
          success: false,
          error: {
            problem: {
              status: 400,
              errorReason: fieldValidationReason,
            },
          },
        })
      })

      it('delivers validation from the non-production wrapper body', async () => {
        const message =
          '400 Bad Request: fields: Periods, Employers, RightsCode, PaymentInfo'
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue(
            Object.assign(new Error(message), {
              name: 'VmstError',
              status: 400,
              body: validationBody,
            }),
          )
        const { templateApiService, handleError, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(handleError).toHaveBeenCalledWith(
          action,
          expect.any(TemplateApiError),
        )
        expect(result).toMatchObject({
          success: false,
          error: {
            problem: {
              status: 400,
              errorReason: fieldValidationReason,
            },
          },
        })
      })

      it('delivers safe field guidance to the user and logs the raw body', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation()
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue({
            ...validationBody,
            errors: {
              'PaymentInfo.Union': ['invalid sensitive-value'],
              'Employers[0].Email': ['invalid sensitive-value'],
              'Unknown.sensitive-path': ['invalid sensitive-value'],
            },
          })
        const { templateApiService, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(result).toMatchObject({
          success: false,
          error: {
            problem: {
              status: 400,
              errorReason:
                'Vinsamlegast yfirfarðu eftirfarandi upplýsingar: Stéttarfélag. Netföng vinnuveitenda. Einnig þarf að yfirfara aðrar upplýsingar í umsókninni. Ef ekki er ljóst hvað þarf að leiðrétta skaltu hafa samband við Vinnumálastofnun.',
            },
          },
        })
        expect(warn).toHaveBeenCalledWith(
          'VMST rejected the parental leave application',
          {
            kind: 'field-validation',
            code: 'FIELD_VALIDATION',
            status: 400,
            httpStatus: 400,
            traceId: 'local-reproduction',
            raw: expect.objectContaining({
              errors: {
                'PaymentInfo.Union': ['invalid sensitive-value'],
                'Employers[0].Email': ['invalid sensitive-value'],
                'Unknown.sensitive-path': ['invalid sensitive-value'],
              },
            }),
            fieldCodes: ['UNION', 'EMPLOYER_EMAIL'],
            hasUnknownFields: true,
          },
        )
        expect(JSON.stringify(result)).not.toContain('sensitive')
        warn.mockRestore()
      })

      it('keeps unknown-only field validation actionable without exposing raw fields', async () => {
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue({
            ...validationBody,
            errors: {
              'Unknown.sensitive-path': ['invalid sensitive-value'],
            },
          })
        const { templateApiService, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(result).toMatchObject({
          success: false,
          error: {
            problem: {
              status: 400,
              errorReason: errorMessages.vmstValidation,
            },
          },
        })
        expect(JSON.stringify(result)).not.toContain('sensitive')
      })

      it.each(['is', 'en'] as const)(
        'composes field guidance server-side using the request locale %s',
        async (locale) => {
          jest
            .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
            .mockRejectedValue({
              ...validationBody,
              errors: {
                'PaymentInfo.Union': ['private-value'],
                'Employers[0].Email': ['private-value'],
              },
            })
          const { templateApiService, action } = performAction()
          action.props.currentUserLocale = locale

          const result = await templateApiService.performAction(action)

          expect(useIntl).toHaveBeenLastCalledWith(['pl.application'], locale)
          expect(result).toMatchObject({
            success: false,
            error: {
              problem: {
                status: 400,
                errorReason:
                  locale === 'en'
                    ? 'Please review: Union. Employer email.'
                    : 'Vinsamlegast yfirfarðu eftirfarandi upplýsingar: Stéttarfélag. Netföng vinnuveitenda.',
              },
            },
          })
          expect(JSON.stringify(result)).not.toContain('private-value')
        },
      )

      it('logs translation failure and preserves a safe validation fallback', async () => {
        const logError = jest.spyOn(logger, 'error').mockImplementation()
        useIntl.mockRejectedValueOnce(new Error('private-error-detail'))
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue(validationBody)
        const { templateApiService, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(result).toMatchObject({
          success: false,
          error: {
            problem: {
              status: 400,
              errorReason: errorMessages.vmstValidation,
            },
          },
        })
        expect(logError).toHaveBeenCalledWith(
          'Failed to translate parental leave validation fields',
        )
        expect(JSON.stringify(logError.mock.calls)).not.toContain(
          'private-error-detail',
        )
        logError.mockRestore()
      })

      it.each([
        new Response(
          JSON.stringify({
            status: 500,
            title: 'An error occured while processing your request.',
            traceId: '|test-trace.',
          }),
          { status: 500 },
        ),
        new Response('<html>Bad gateway</html>', { status: 502 }),
        new Error('Network failed with sensitive data'),
      ])(
        'keeps real failures generic for the user and logs the raw error: %p',
        async (error) => {
          const logError = jest.spyOn(logger, 'error').mockImplementation()
          jest
            .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
            .mockRejectedValue(error)
          const { templateApiService, action } = performAction()

          const result = await templateApiService.performAction(action)

          expect(result).toMatchObject({
            success: false,
            error: {
              problem: {
                status: 500,
                errorReason: coreErrorMessages.defaultTemplateApiError,
              },
            },
          })
          expect(JSON.stringify(result)).not.toContain('sensitive data')
          expect(logError).toHaveBeenCalledWith(
            'Failed to process the parental leave application',
            expect.objectContaining({
              code: 'UNKNOWN_UPSTREAM_ERROR',
              status: 500,
              raw: expect.anything(),
            }),
          )
          logError.mockRestore()
        },
      )

      it('logs the stack and message of a non-HTTP failure', async () => {
        const logError = jest.spyOn(logger, 'error').mockImplementation()
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue(new Error('connect ETIMEDOUT'))
        const { templateApiService, action } = performAction()

        await templateApiService.performAction(action)

        expect(logError).toHaveBeenCalledWith(
          'Failed to process the parental leave application',
          expect.objectContaining({
            raw: expect.objectContaining({
              name: 'Error',
              message: 'connect ETIMEDOUT',
              stack: expect.any(String),
            }),
          }),
        )
        logError.mockRestore()
      })

      it('shows an unmapped VMST rejection as received and logs it raw', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation()
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue({
            status: 'Óþekkt villa <b>með</b> [tengli](http://x) (123)',
            id: null,
          })
        const { templateApiService, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(result).toMatchObject({
          success: false,
          error: {
            problem: {
              status: 400,
              errorReason:
                'Vinnumálastofnun hafnaði innsendingu: Óþekkt villa <b>með</b> [tengli](http://x) (123)',
            },
          },
        })
        expect(warn).toHaveBeenCalledWith(
          'VMST rejected the parental leave application',
          expect.objectContaining({
            kind: 'rejection',
            code: 'UNMAPPED_REJECTION',
            status: 400,
            raw: {
              status: 'Óþekkt villa <b>með</b> [tengli](http://x) (123)',
              id: null,
            },
          }),
        )
        warn.mockRestore()
      })

      it('shows the raw text of an unmapped rejection when translation fails', async () => {
        const logError = jest.spyOn(logger, 'error').mockImplementation()
        useIntl.mockRejectedValueOnce(new Error('translation unavailable'))
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue({ status: 'Óþekkt villa', id: null })
        const { templateApiService, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(result).toMatchObject({
          success: false,
          error: { problem: { status: 400, errorReason: 'Óþekkt villa' } },
        })
        logError.mockRestore()
      })

      it('logs the raw rejection together with how it was mapped', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation()
        jest
          .spyOn(parentalLeaveApi, 'parentalLeaveSetParentalLeave')
          .mockRejectedValue({
            status: 500,
            body: {
              status: 'Óþekkt dagsetning (sensitive-value)',
              id: null,
            },
          })
        const { templateApiService, action } = performAction()

        const result = await templateApiService.performAction(action)

        expect(warn).toHaveBeenCalledWith(
          'VMST rejected the parental leave application',
          expect.objectContaining({
            code: 'INVALID_DATE',
            status: 400,
            httpStatus: 500,
            raw: { status: 'Óþekkt dagsetning (sensitive-value)', id: null },
          }),
        )
        expect(JSON.stringify(result)).not.toContain('sensitive-value')
        warn.mockRestore()
      })
    },
  )

  describe('setApplicationFundId', () => {
    it('should return applicationFundId from VMST application information', async () => {
      const application = createApplication()
      applicationGetApplicationInformation.mockResolvedValue({
        applicationFundId: '2025-03076',
      })

      const res = await parentalLeaveService.setApplicationFundId({
        application,
      } as TemplateApiModuleActionProps)

      expect(applicationGetApplicationInformation).toHaveBeenCalledWith({
        applicationId: application.id,
      })
      expect(res).toBe('2025-03076')
    })

    it('should return null when VMST application information has no applicationFundId', async () => {
      const application = createApplication()
      applicationGetApplicationInformation.mockResolvedValue({})

      const res = await parentalLeaveService.setApplicationFundId({
        application,
      } as TemplateApiModuleActionProps)

      expect(res).toBeNull()
    })

    it('should keep existing applicationFundId without calling VMST application information', async () => {
      const application = createApplication()
      application.externalData.navId = {
        data: '2025-03076',
        date: new Date(),
        status: 'success',
      }

      const res = await parentalLeaveService.setApplicationFundId({
        application,
      } as TemplateApiModuleActionProps)

      expect(applicationGetApplicationInformation).not.toHaveBeenCalled()
      expect(res).toBe('2025-03076')
    })
  })

  describe('createPeriodsDTO', () => {
    it('should return 2 periods with "M-S-GR,ORLOF-FBF" rightsCodePeriod and ratio in days', async () => {
      const application = createApplication()

      set(application, 'answers.periods[1]', {
        ratio: '80',
        useLength: 'no',
        startDate: '2025-03-12',
        endDate: '2025-09-11',
      })
      const periods = get(application.answers, 'periods') as object as Period[]
      const rights = 'M-S-GR,ORLOF-FBF'

      const res = parentalLeaveService.createPeriodsDTO(periods, false, rights)

      expect(res).toEqual([
        {
          from: '2021-05-17',
          to: '2022-01-01',
          ratio: 'D225',
          approved: false,
          paid: false,
          rightsCodePeriod: rights,
        },
        {
          from: '2025-03-12',
          to: '2025-09-11',
          ratio: 'D144',
          approved: false,
          paid: false,
          rightsCodePeriod: rights,
        },
      ])
    })
    it('Should return date_of_birth_months if actualDateOfBirth, useLength is NO and endDateAdjustLength includes YES', async () => {
      const application = createApplication()

      set(application, 'answers.periods', [
        {
          ratio: '100',
          endDate: '2025-07-16',
          startDate: '2025-07-02',
          useLength: 'no',
          firstPeriodStart: 'actualDateOfBirth',
          endDateAdjustLength: ['yes'],
        },
        {
          ratio: '100',
          endDate: '2025-07-31',
          startDate: '2025-07-17',
          useLength: 'no',
          firstPeriodStart: 'specificDate',
        },
      ])
      const periods = get(application.answers, 'periods') as object as Period[]
      const rights = 'M-S-GR,ORLOF-FBF'

      const res = parentalLeaveService.createPeriodsDTO(periods, true, rights)

      expect(res).toEqual([
        {
          from: 'date_of_birth_months',
          to: '2025-07-16',
          ratio: 'D15',
          approved: false,
          paid: false,
          rightsCodePeriod: rights,
        },
        {
          from: '2025-07-17',
          to: '2025-07-31',
          ratio: 'D14',
          approved: false,
          paid: false,
          rightsCodePeriod: rights,
        },
      ])
    })

    it('Should return date_of_birth if actualDateOfBirth, useLength is NO and endDateAdjustLength does not include YES', async () => {
      const application = createApplication()

      set(application, 'answers.periods', [
        {
          ratio: '100',
          endDate: '2025-07-16',
          startDate: '2025-07-02',
          useLength: 'no',
          firstPeriodStart: 'actualDateOfBirth',
          endDateAdjustLength: [],
        },
        {
          ratio: '100',
          endDate: '2025-07-31',
          startDate: '2025-07-17',
          useLength: 'no',
          firstPeriodStart: 'specificDate',
        },
      ])
      const periods = get(application.answers, 'periods') as object as Period[]
      const rights = 'M-S-GR,ORLOF-FBF'

      const res = parentalLeaveService.createPeriodsDTO(periods, true, rights)

      expect(res).toEqual([
        {
          from: 'date_of_birth',
          to: '2025-07-16',
          ratio: 'D15',
          approved: false,
          paid: false,
          rightsCodePeriod: rights,
        },
        {
          from: '2025-07-17',
          to: '2025-07-31',
          ratio: 'D14',
          approved: false,
          paid: false,
          rightsCodePeriod: rights,
        },
      ])
    })
  })

  describe('createRightsDTO', () => {
    it('should return 2 applicationRights, basic rights, single parent rights, and multiple Birth', async () => {
      const application = createApplication()

      set(application, 'answers.periods[1]', {
        ratio: '100',
        useLength: 'no',
        startDate: '2025-03-12',
        endDate: '2025-09-14',
      })
      set(application, 'answers.multipleBirths.hasMultipleBirths', YES)
      set(application, 'answers.multipleBirthsRequestDays', 79)
      set(application, 'answers.multipleBirths.multipleBirths', 2)
      set(application, 'answers.otherParentObj.chooseOtherParent', SINGLE)

      const res = await parentalLeaveService.createRightsDTO(application)

      expect(res).toEqual([
        {
          days: '180',
          daysLeft: '0',
          months: '6.0',
          rightsDescription: 'Grunnréttur móður',
          rightsUnit: 'M-L-GR',
        },
        {
          days: '180',
          daysLeft: '0',
          months: '6.0',
          rightsDescription: 'Eitt foreldri',
          rightsUnit: 'EITTFOR',
        },
        {
          days: '180',
          daysLeft: '132',
          months: '6.0',
          rightsDescription: 'Fjölburafæðing (orlof)',
          rightsUnit: 'ORLOF-FBF',
        },
      ])
    })

    it('should return 1 applicationRights, basic rights', async () => {
      const application = createApplication()

      set(application, 'answers.requestRights', {})

      const res = await parentalLeaveService.createRightsDTO(application)

      expect(res).toEqual([
        {
          days: '180',
          daysLeft: '0',
          months: '6.0',
          rightsDescription: 'Grunnréttur móður',
          rightsUnit: 'M-L-GR',
        },
      ])
    })

    it('should return 2 applicationRights, basic rights, multiple Birth', async () => {
      const application = createApplication()

      set(application, 'answers.multipleBirths.hasMultipleBirths', YES)
      set(application, 'answers.multipleBirthsRequestDays', 79)
      set(application, 'answers.multipleBirths.multipleBirths', 2)

      const res = await parentalLeaveService.createRightsDTO(application)

      expect(res).toEqual([
        {
          days: '180',
          daysLeft: '0',
          months: '6.0',
          rightsDescription: 'Grunnréttur móður',
          rightsUnit: 'M-L-GR',
        },
        {
          days: '79',
          daysLeft: '34',
          months: '2.6',
          rightsDescription: 'Fjölburafæðing (orlof)',
          rightsUnit: 'ORLOF-FBF',
        },
      ])
    })

    it('should return 2 applicationRights, one basic rights and one for rights transfer', async () => {
      const application = createApplication()

      set(application, 'answers.periods[0]', {
        ratio: '100',
        useLength: 'no',
        startDate: '2025-03-12',
        endDate: '2025-09-14',
      })

      const res = await parentalLeaveService.createRightsDTO(application)

      expect(res).toEqual([
        {
          days: '180',
          daysLeft: '0',
          months: '6.0',
          rightsDescription: 'Grunnréttur móður',
          rightsUnit: 'M-L-GR',
        },
        {
          days: '45',
          daysLeft: '42',
          months: '1.5',
          rightsDescription: 'Framsal grunnréttur',
          rightsUnit: 'FSAL-GR',
        },
      ])
    })
  })

  describe('sendApplication', () => {
    it('should send an email if applicant is employed by an employer and is not reciving benefits', async () => {
      const application = createApplication()
      set(application.answers, 'employment.isSelfEmployed', NO)
      set(application.answers, 'applicationType.option', PARENTAL_LEAVE)
      set(application.answers, 'employment.isReceivingUnemploymentBenefits', NO)
      const mockedSendEmail = jest.fn()

      jest.spyOn(sharedService, 'sendEmail').mockImplementation(mockedSendEmail)

      const auth: TemplateApiModuleActionProps['auth'] = {
        authorization: '',
        client: '',
        nationalId,
        scope: [''],
      }

      await parentalLeaveService.sendApplication({
        application,
        auth,
        currentUserLocale: 'is',
      })

      // One email to the applicant and one to the employer
      expect(mockedSendEmail.mock.calls.length).toBe(2)
    })

    it('should not send an email if applicant is reciving benefits', async () => {
      const application = createApplication()
      set(application.answers, 'employment.isSelfEmployed', NO)
      set(application.answers, 'applicationType.option', PARENTAL_LEAVE)
      set(
        application.answers,
        'employment.isReceivingUnemploymentBenefits',
        YES,
      )
      const mockedSendEmail = jest.fn()

      jest.spyOn(sharedService, 'sendEmail').mockImplementation(mockedSendEmail)

      const auth: TemplateApiModuleActionProps['auth'] = {
        authorization: '',
        client: '',
        nationalId,
        scope: [''],
      }

      await parentalLeaveService.sendApplication({
        application,
        auth,
        currentUserLocale: 'is',
      })

      // One email to the applicant and one to the employer
      expect(mockedSendEmail.mock.calls.length).toBe(0)
    })

    it('should not send an email if applicant is self employed', async () => {
      const application = createApplication()
      set(application.answers, 'employment.isSelfEmployed', YES)

      const mockedSendEmail = jest.fn()

      jest.spyOn(sharedService, 'sendEmail').mockImplementation(mockedSendEmail)

      // Also need to mock the pdf here
      jest.spyOn(parentalLeaveService, 'getPdf').mockImplementation(jest.fn())

      const auth: TemplateApiModuleActionProps['auth'] = {
        authorization: '',
        client: '',
        nationalId,
        scope: [''],
      }

      await parentalLeaveService.sendApplication({
        application,
        auth,
        currentUserLocale: 'is',
      })

      // No email should be sent since applicant is aware of their own approval
      expect(mockedSendEmail.mock.calls.length).toBe(0)
    })

    it('should not send an email if application is grant', async () => {
      const application = createApplication()
      set(application.answers, 'applicationType.option', PARENTAL_GRANT)

      const mockedSendEmail = jest.fn()

      jest.spyOn(sharedService, 'sendEmail').mockImplementation(mockedSendEmail)

      // Also need to mock the pdf here
      jest.spyOn(parentalLeaveService, 'getPdf').mockImplementation(jest.fn())

      const auth: TemplateApiModuleActionProps['auth'] = {
        authorization: '',
        client: '',
        nationalId,
        scope: [''],
      }

      await parentalLeaveService.sendApplication({
        application,
        auth,
        currentUserLocale: 'is',
      })

      // No email should be sent since applicant is aware of their own approval
      expect(mockedSendEmail.mock.calls.length).toBe(0)
    })
  })
})
