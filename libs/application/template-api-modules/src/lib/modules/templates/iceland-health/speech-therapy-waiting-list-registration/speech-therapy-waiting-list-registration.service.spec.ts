import { coreErrorMessages, NO, YES } from '@island.is/application/core'
import { createApplication } from '@island.is/application/testing'
import { errorMessages } from '@island.is/application/templates/iceland-health/speech-therapy-waiting-list-registration'
import { ApplicationTypes, FormValue } from '@island.is/application/types'
import type { DigitalIcelandApi } from '@island.is/clients/icelandic-health-insurance/speech-therapy'
import { FetchError } from '@island.is/clients/middlewares'
import { StaticText } from '@island.is/shared/types'
import { createCurrentUser } from '@island.is/testing/fixtures'
import type { TemplateApiModuleActionProps } from '../../../../types'
import type { NationalRegistryV3Service } from '../../../shared/api/national-registry-v3/national-registry-v3.service'
import { SpeechTherapyWaitingListRegistrationService } from './speech-therapy-waiting-list-registration.service'

const CHILD_ON_LIST = '1111111111'
const CHILD_NOT_ON_LIST = '2222222222'
const CHILD_NOT_GUARDIAN = '3333333333'

const mockNationalRegistryV3Service = {
  childrenCustodyInformation: jest.fn(),
}

const mockDigitalIcelandApi = {
  withMiddleware: jest.fn(),
  getV1DigitalIcelandEntriesKennitalaVerify: jest.fn(),
  getV1DigitalIcelandLanguages: jest.fn(),
  getV1DigitalIcelandAvailableLocations: jest.fn(),
  getV1DigitalIcelandSpeechPathologists: jest.fn(),
  getV1DigitalIcelandRejectionReasons: jest.fn(),
  putV1DigitalIcelandEntriesKennitala: jest.fn(),
  putV1DigitalIcelandEntriesKennitalaReject: jest.fn(),
}

const createActionProps = (answers: FormValue = {}) =>
  ({
    application: createApplication({
      typeId: ApplicationTypes.SPEECH_THERAPY_WAITING_LIST_REGISTRATION,
      answers: {
        childNationalId: CHILD_ON_LIST,
        confirmCorrectInfo: [YES],
        ...answers,
      },
      externalData: {
        children: {
          data: [{ nationalId: CHILD_ON_LIST, fullName: 'Barn Barnsson' }],
          date: new Date(),
          status: 'success',
        },
      },
    }),
    auth: createCurrentUser(),
    currentUserLocale: 'is',
  } as TemplateApiModuleActionProps)

const templateApiError = (
  status: number,
  title: StaticText,
  summary: StaticText,
) => ({ problem: { status, errorReason: { title, summary } } })

const unavailable = templateApiError(
  500,
  coreErrorMessages.defaultTemplateApiError,
  coreErrorMessages.errorDataProviderHealthInsuranceCantBeReached,
)

const mockVerify = (statusByChild: Record<string, number>) =>
  mockDigitalIcelandApi.getV1DigitalIcelandEntriesKennitalaVerify.mockImplementation(
    async ({ kennitala }: { kennitala: string }) => {
      const status = statusByChild[kennitala]
      if (status !== 204) {
        throw await FetchError.buildMock({ status })
      }
    },
  )

describe('SpeechTherapyWaitingListRegistrationService', () => {
  let service: SpeechTherapyWaitingListRegistrationService

  beforeEach(() => {
    jest.clearAllMocks()
    mockDigitalIcelandApi.withMiddleware.mockReturnValue(mockDigitalIcelandApi)
    mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitala.mockResolvedValue(
      undefined,
    )
    mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitalaReject.mockResolvedValue(
      undefined,
    )
    service = new SpeechTherapyWaitingListRegistrationService(
      mockNationalRegistryV3Service as unknown as NationalRegistryV3Service,
      mockDigitalIcelandApi as unknown as DigitalIcelandApi,
    )
  })

  describe('getChildren', () => {
    beforeEach(() => {
      mockNationalRegistryV3Service.childrenCustodyInformation.mockResolvedValue(
        [
          { nationalId: CHILD_ON_LIST, fullName: 'Barn Barnsson', age: 7 },
          { nationalId: CHILD_NOT_ON_LIST, fullName: 'Annað Barn', age: 5 },
          { nationalId: CHILD_NOT_GUARDIAN, fullName: 'Þriðja Barn', age: 4 },
        ],
      )
    })

    it('keeps only children that verify reports as awaiting approval', async () => {
      mockVerify({
        [CHILD_ON_LIST]: 204,
        [CHILD_NOT_ON_LIST]: 404,
        [CHILD_NOT_GUARDIAN]: 403,
      })

      await expect(service.getChildren(createActionProps())).resolves.toEqual([
        { nationalId: CHILD_ON_LIST, fullName: 'Barn Barnsson' },
      ])
    })

    it('throws when no child is awaiting approval', async () => {
      mockVerify({
        [CHILD_ON_LIST]: 404,
        [CHILD_NOT_ON_LIST]: 404,
        [CHILD_NOT_GUARDIAN]: 403,
      })

      await expect(
        service.getChildren(createActionProps()),
      ).rejects.toMatchObject(
        templateApiError(
          400,
          errorMessages.noChildOnWaitingListTitle,
          errorMessages.noChildOnWaitingListSummary,
        ),
      )
    })

    it('reports Sjúkratryggingar as unreachable when verify fails', async () => {
      mockVerify({
        [CHILD_ON_LIST]: 204,
        [CHILD_NOT_ON_LIST]: 500,
        [CHILD_NOT_GUARDIAN]: 403,
      })

      await expect(
        service.getChildren(createActionProps()),
      ).rejects.toMatchObject(unavailable)
    })
  })

  it.each([
    [
      'getLanguages',
      'getV1DigitalIcelandLanguages',
      errorMessages.languagesUnavailableSummary,
    ],
    [
      'getAvailableLocations',
      'getV1DigitalIcelandAvailableLocations',
      errorMessages.locationsUnavailableSummary,
    ],
    [
      'getRejectionReasons',
      'getV1DigitalIcelandRejectionReasons',
      errorMessages.rejectionReasonsUnavailableSummary,
    ],
  ] as const)(
    '%s throws when there are no options',
    async (action, clientMethod, summary) => {
      mockDigitalIcelandApi[clientMethod].mockResolvedValue([])

      await expect(service[action](createActionProps())).rejects.toMatchObject(
        templateApiError(400, errorMessages.optionsUnavailableTitle, summary),
      )
    },
  )

  it('getSpeechPathologists allows an empty list', async () => {
    mockDigitalIcelandApi.getV1DigitalIcelandSpeechPathologists.mockResolvedValue(
      [],
    )

    await expect(
      service.getSpeechPathologists(createActionProps()),
    ).resolves.toEqual([])
  })

  it.each([
    ['getLanguages', 'getV1DigitalIcelandLanguages'],
    ['getAvailableLocations', 'getV1DigitalIcelandAvailableLocations'],
    ['getSpeechPathologists', 'getV1DigitalIcelandSpeechPathologists'],
    ['getRejectionReasons', 'getV1DigitalIcelandRejectionReasons'],
  ] as const)(
    '%s reports Sjúkratryggingar as unreachable when the request fails',
    async (action, clientMethod) => {
      mockDigitalIcelandApi[clientMethod].mockRejectedValue(
        await FetchError.buildMock({ status: 500 }),
      )

      await expect(service[action](createActionProps())).rejects.toMatchObject(
        unavailable,
      )
    },
  )

  describe('sendApplication', () => {
    const acceptAnswers = {
      waitingList: { consent: YES },
      otherInformation: {
        languages: [{ language: 'is' }],
        locations: [{ location: '3' }],
      },
    }
    const declineAnswers = { waitingList: { consent: NO, declineReason: '2' } }

    it('accepts the entry of the selected child when consent is given', async () => {
      await service.sendApplication(
        createActionProps({
          ...acceptAnswers,
          child: { nationalId: CHILD_NOT_ON_LIST },
        }),
      )

      expect(
        mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitala,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ kennitala: CHILD_ON_LIST }),
      )
      expect(
        mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitalaReject,
      ).not.toHaveBeenCalled()
    })

    it('rejects the entry of the selected child when consent is declined', async () => {
      await service.sendApplication(
        createActionProps({
          ...declineAnswers,
          child: { nationalId: CHILD_NOT_ON_LIST },
        }),
      )

      expect(
        mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitalaReject,
      ).toHaveBeenCalledWith({
        kennitala: CHILD_ON_LIST,
        waitingListEntryRejectRequestModel: { reasonId: 2 },
      })
      expect(
        mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitala,
      ).not.toHaveBeenCalled()
    })

    it.each([
      [
        'there are no languages',
        {
          ...acceptAnswers,
          otherInformation: {
            ...acceptAnswers.otherInformation,
            languages: [],
          },
        },
      ],
      [
        'the only location row is empty',
        {
          ...acceptAnswers,
          otherInformation: {
            ...acceptAnswers.otherInformation,
            locations: [{ location: '' }],
          },
        },
      ],
      [
        'a location is not an id',
        {
          ...acceptAnswers,
          otherInformation: {
            ...acceptAnswers.otherInformation,
            locations: [{ location: '3' }, { location: 'abc' }],
          },
        },
      ],
      [
        'the decline reason is empty',
        { waitingList: { consent: NO, declineReason: '' } },
      ],
      [
        'the decline reason is not an id',
        { waitingList: { consent: NO, declineReason: 'abc' } },
      ],
      ['consent is missing', { waitingList: {} }],
      [
        'the information is not confirmed as correct',
        { ...acceptAnswers, confirmCorrectInfo: [] },
      ],
      [
        'a speech pathologist is chosen without the confirmation',
        {
          ...acceptAnswers,
          otherInformation: {
            ...acceptAnswers.otherInformation,
            chosenSpeechPathologist: '1234567890',
          },
        },
      ],
    ])('sends nothing when %s', async (_, answers) => {
      await expect(
        service.sendApplication(createActionProps(answers)),
      ).rejects.toThrow()

      expect(
        mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitala,
      ).not.toHaveBeenCalled()
      expect(
        mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitalaReject,
      ).not.toHaveBeenCalled()
    })

    it('sends nothing when the selected child was not verified', async () => {
      await expect(
        service.sendApplication(
          createActionProps({
            ...acceptAnswers,
            childNationalId: CHILD_NOT_ON_LIST,
          }),
        ),
      ).rejects.toThrow()

      expect(
        mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitala,
      ).not.toHaveBeenCalled()
      expect(
        mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitalaReject,
      ).not.toHaveBeenCalled()
    })

    const putCases = [
      ['accept', acceptAnswers, 'putV1DigitalIcelandEntriesKennitala'],
      ['reject', declineAnswers, 'putV1DigitalIcelandEntriesKennitalaReject'],
    ] as const

    it.each(putCases)(
      'reports that the entry is no longer awaiting approval when the %s PUT returns 404',
      async (_, answers, clientMethod) => {
        mockDigitalIcelandApi[clientMethod].mockRejectedValue(
          await FetchError.buildMock({ status: 404 }),
        )

        await expect(
          service.sendApplication(createActionProps(answers)),
        ).rejects.toMatchObject(
          templateApiError(
            400,
            errorMessages.notAwaitingApprovalTitle,
            errorMessages.notAwaitingApprovalSummary,
          ),
        )
      },
    )

    it.each(putCases)(
      'reports Sjúkratryggingar as unreachable when the %s PUT returns 500',
      async (_, answers, clientMethod) => {
        mockDigitalIcelandApi[clientMethod].mockRejectedValue(
          await FetchError.buildMock({ status: 500 }),
        )

        await expect(
          service.sendApplication(createActionProps(answers)),
        ).rejects.toMatchObject(unavailable)
      },
    )
  })
})
