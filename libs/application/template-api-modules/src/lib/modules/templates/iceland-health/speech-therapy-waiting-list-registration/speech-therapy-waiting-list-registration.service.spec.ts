import { NO, YES } from '@island.is/application/core'
import { createApplication } from '@island.is/application/testing'
import { ApplicationTypes, FormValue } from '@island.is/application/types'
import type { DigitalIcelandApi } from '@island.is/clients/icelandic-health-insurance/speech-therapy'
import { FetchError } from '@island.is/clients/middlewares'
import { TemplateApiError } from '@island.is/nest/problem'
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
  getV1DigitalIcelandRejectionReasons: jest.fn(),
  putV1DigitalIcelandEntriesKennitala: jest.fn(),
  putV1DigitalIcelandEntriesKennitalaReject: jest.fn(),
}

const createActionProps = (answers: FormValue = {}) =>
  ({
    application: createApplication({
      typeId: ApplicationTypes.SPEECH_THERAPY_WAITING_LIST_REGISTRATION,
      answers: { childNationalId: CHILD_ON_LIST, ...answers },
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

      await expect(service.getChildren(createActionProps())).rejects.toThrow(
        TemplateApiError,
      )
    })

    it('rethrows other verify errors', async () => {
      mockVerify({
        [CHILD_ON_LIST]: 204,
        [CHILD_NOT_ON_LIST]: 500,
        [CHILD_NOT_GUARDIAN]: 403,
      })

      await expect(
        service.getChildren(createActionProps()),
      ).rejects.toMatchObject({ name: 'FetchError', status: 500 })
    })
  })

  it.each([
    ['getLanguages', 'getV1DigitalIcelandLanguages'],
    ['getAvailableLocations', 'getV1DigitalIcelandAvailableLocations'],
    ['getRejectionReasons', 'getV1DigitalIcelandRejectionReasons'],
  ] as const)(
    '%s throws when there are no options',
    async (action, clientMethod) => {
      mockDigitalIcelandApi[clientMethod].mockResolvedValue([])

      await expect(service[action](createActionProps())).rejects.toThrow(
        TemplateApiError,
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

    it.each([
      ['accept', acceptAnswers, 'putV1DigitalIcelandEntriesKennitala', 404],
      ['accept', acceptAnswers, 'putV1DigitalIcelandEntriesKennitala', 403],
      [
        'reject',
        declineAnswers,
        'putV1DigitalIcelandEntriesKennitalaReject',
        404,
      ],
      [
        'reject',
        declineAnswers,
        'putV1DigitalIcelandEntriesKennitalaReject',
        403,
      ],
    ] as const)(
      'throws a TemplateApiError when the %s PUT returns %s',
      async (_, answers, clientMethod, status) => {
        mockDigitalIcelandApi[clientMethod].mockRejectedValue(
          await FetchError.buildMock({ status }),
        )

        await expect(
          service.sendApplication(createActionProps(answers)),
        ).rejects.toThrow(TemplateApiError)
      },
    )

    it('rethrows other errors from Sjúkratryggingar', async () => {
      mockDigitalIcelandApi.putV1DigitalIcelandEntriesKennitalaReject.mockRejectedValue(
        await FetchError.buildMock({ status: 500 }),
      )

      await expect(
        service.sendApplication(createActionProps(declineAnswers)),
      ).rejects.toMatchObject({ name: 'FetchError', status: 500 })
    })
  })
})
