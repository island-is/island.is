import type { User } from '@island.is/auth-nest-tools'
import {
  AlertMessageTypeEnum,
  AppealSummonsDataCounselTypeEnum,
  AppealVerdictResponse,
  AppealSummonsDataRecipientRoleEnum,
  AppealSummonsResponse,
  CounselInfoDefenderChoiceEnum,
  Defender,
  ItemsLinkTypeEnum,
  ItemsTypeEnum,
  JudicialSystemSPClientService,
  UpdateAppealSummonsDtoDefenderChoiceEnum,
  UpdateVerdictAppealDecisionDtoVerdictAppealDecisionEnum,
} from '@island.is/clients/judicial-system-sp'
import { IntlService } from '@island.is/cms-translations'
import { m } from '../messages'
import {
  AppealSummonsChoice,
  AppealSummonsRole,
} from '../models/law-and-order/appealSummons.model'
import { ItemType, LinkType } from '../models/law-and-order/item.model'
import { AppealDecision } from '../models/law-and-order/verdict.model'
import { CourtOfAppealsService } from './court-of-appeals.service'

const user = { nationalId: '0101302989' } as User

const formatMessage = (descriptor: string | { id: string }) =>
  typeof descriptor === 'string' ? descriptor : descriptor.id

type CounselOverrides = {
  recipientRole?: AppealSummonsDataRecipientRoleEnum
  defenderChoice?: CounselInfoDefenderChoiceEnum
  defenderName?: string
  canEdit?: boolean
}

const appealVerdictResponse = (
  overrides: Partial<AppealVerdictResponse> = {},
): AppealVerdictResponse =>
  ({
    caseId: 'case-1',
    title: 'Dómur Landsréttar',
    groups: [
      {
        label: 'Dómur Landsréttar',
        items: [
          {
            label: 'Málsnúmer',
            value: '58/2025',
            type: ItemsTypeEnum.Text,
          },
        ],
      },
      {
        label: 'Áfrýjun',
        items: [
          {
            label: 'Ég tek frest',
            value: 'POSTPONE',
            type: ItemsTypeEnum.RadioButton,
          },
          {
            label: 'Ég uni dómnum',
            value: 'ACCEPT',
            type: ItemsTypeEnum.RadioButton,
          },
        ],
      },
    ],
    ...overrides,
  } as unknown as AppealVerdictResponse)

const appealSummonsResponse = (overrides: CounselOverrides = {}) => {
  const { recipientRole, defenderChoice, defenderName, canEdit } = {
    recipientRole: AppealSummonsDataRecipientRoleEnum.DEFENDANT,
    defenderChoice: CounselInfoDefenderChoiceEnum.CHOOSE,
    defenderName: 'Anna Lögmaður',
    canEdit: false,
    ...overrides,
  }

  return {
    caseId: 'case-1',
    data: {
      title: 'Áfrýjunarstefna',
      appealSummonsInfoText: 'Málið verður tekið til meðferðar',
      subtitle: 'Landsréttur, Vesturgötu 2',
      groups: [
        {
          label: 'Málsnúmer 1/2026',
          items: [
            {
              label: 'Netfang',
              value: 'landsrettur@landsrettur.is',
              type: ItemsTypeEnum.Text,
              linkType: ItemsLinkTypeEnum.Email,
            },
          ],
        },
      ],
      alerts: [{ type: AlertMessageTypeEnum.Success, message: 'Birt' }],
      hasBeenServed: true,
      hasChosenCounsel: true,
      counselType: AppealSummonsDataCounselTypeEnum.DEFENDER,
      recipientRole,
    },
    counselInfo: {
      defenderChoice,
      defenderName,
      canEdit,
      courtContactInfo: canEdit ? undefined : 'Hafið samband við Landsrétt',
    },
  } as unknown as AppealSummonsResponse
}

describe('CourtOfAppealsService', () => {
  let api: jest.Mocked<
    Pick<
      JudicialSystemSPClientService,
      | 'getCourtOfAppealsLawyers'
      | 'getAppealSummons'
      | 'patchAppealSummons'
      | 'getAppealVerdict'
      | 'patchAppealVerdict'
    >
  >
  let service: CourtOfAppealsService

  beforeEach(() => {
    api = {
      getCourtOfAppealsLawyers: jest.fn(),
      getAppealSummons: jest.fn(),
      patchAppealSummons: jest.fn(),
      getAppealVerdict: jest.fn(),
      patchAppealVerdict: jest.fn(),
    }
    const intlService = {
      useIntl: jest.fn().mockResolvedValue({ formatMessage }),
    }
    service = new CourtOfAppealsService(
      api as unknown as JudicialSystemSPClientService,
      intlService as unknown as IntlService,
    )
  })

  describe('getLawyers', () => {
    it('maps the Court of Appeals lawyers and skips a missing practice', async () => {
      api.getCourtOfAppealsLawyers.mockResolvedValue([
        { nationalId: '1111111111', name: 'Anna', practice: 'Lögmenn ehf.' },
        { nationalId: '2222222222', name: 'Bjarni' },
      ] as Array<Defender>)

      const result = await service.getLawyers(
        user,
        AppealSummonsRole.DEFENDANT,
        'is',
      )

      expect(api.getCourtOfAppealsLawyers).toHaveBeenCalledWith(user)
      expect(result.lawyers).toEqual([
        { title: 'Anna, Lögmenn ehf.', nationalId: '1111111111' },
        { title: 'Bjarni', nationalId: '2222222222' },
      ])
    })

    it('returns an empty list when the client returns nothing', async () => {
      api.getCourtOfAppealsLawyers.mockResolvedValue(
        null as unknown as Array<Defender>,
      )

      const result = await service.getLawyers(
        user,
        AppealSummonsRole.DEFENDANT,
        'is',
      )

      expect(result.lawyers).toEqual([])
    })

    it('returns the choices for the given role', async () => {
      api.getCourtOfAppealsLawyers.mockResolvedValue([])

      const result = await service.getLawyers(
        user,
        AppealSummonsRole.CIVIL_CLAIMANT,
        'en',
      )

      expect(result.choices).toEqual([
        {
          cacheId: `${AppealSummonsRole.CIVIL_CLAIMANT}-${AppealSummonsChoice.WAIVE}-en`,
          id: AppealSummonsChoice.WAIVE,
          label: m.appealSummonsWaiveLegalRepresentative.id,
        },
        {
          cacheId: `${AppealSummonsRole.CIVIL_CLAIMANT}-${AppealSummonsChoice.CHOOSE}-en`,
          id: AppealSummonsChoice.CHOOSE,
          label: m.appealSummonsChooseLegalRepresentative.id,
        },
      ])
    })
  })

  describe('getAppealSummons', () => {
    it('returns null when the client returns nothing', async () => {
      api.getAppealSummons.mockResolvedValue(
        null as unknown as AppealSummonsResponse,
      )

      expect(await service.getAppealSummons(user, 'case-1', 'is')).toBeNull()
    })

    it('maps the appeal summons response', async () => {
      api.getAppealSummons.mockResolvedValue(appealSummonsResponse())

      const result = await service.getAppealSummons(user, 'case-1', 'is')

      expect(api.getAppealSummons).toHaveBeenCalledWith('case-1', user, 'is')
      expect(result).toEqual({
        id: 'case-1is',
        caseId: 'case-1',
        role: AppealSummonsRole.DEFENDANT,
        hasBeenServed: true,
        hasChosen: true,
        choice: AppealSummonsChoice.CHOOSE,
        chosenLawyer: `${m.chooseMessage.id}, Anna Lögmaður`,
        canEditChoice: false,
        courtContactInfo: 'Hafið samband við Landsrétt',
        groups: [
          {
            label: 'Málsnúmer 1/2026',
            items: [
              {
                label: 'Netfang',
                value: 'landsrettur@landsrettur.is',
                type: ItemType.Text,
                linkType: LinkType.Email,
              },
            ],
          },
        ],
        confirmation: 'Birt',
        description: 'Landsréttur, Vesturgötu 2',
        information: 'Málið verður tekið til meðferðar',
      })
    })

    it('uses the civil claimant role and its choice text', async () => {
      api.getAppealSummons.mockResolvedValue(
        appealSummonsResponse({
          recipientRole: AppealSummonsDataRecipientRoleEnum.CIVILCLAIMANT,
          defenderChoice: CounselInfoDefenderChoiceEnum.WAIVE,
          defenderName: undefined,
          canEdit: true,
        }),
      )

      const result = await service.getAppealSummons(user, 'case-1', 'is')

      expect(result?.role).toBe(AppealSummonsRole.CIVIL_CLAIMANT)
      expect(result?.choice).toBe(AppealSummonsChoice.WAIVE)
      expect(result?.chosenLawyer).toBe(
        m.appealSummonsWaiveLegalRepresentative.id,
      )
      expect(result?.canEditChoice).toBe(true)
      expect(result?.courtContactInfo).toBeUndefined()
    })

    it('leaves choice and chosen lawyer empty when nothing has been chosen', async () => {
      api.getAppealSummons.mockResolvedValue(
        appealSummonsResponse({
          defenderChoice: undefined,
          defenderName: undefined,
        }),
      )

      const result = await service.getAppealSummons(user, 'case-1', 'is')

      expect(result?.choice).toBeUndefined()
      expect(result?.chosenLawyer).toBeUndefined()
    })

    it('handles a response without counsel info', async () => {
      api.getAppealSummons.mockResolvedValue({
        ...appealSummonsResponse(),
        counselInfo: undefined,
      } as unknown as AppealSummonsResponse)

      const result = await service.getAppealSummons(user, 'case-1', 'is')

      expect(result?.choice).toBeUndefined()
      expect(result?.chosenLawyer).toBeUndefined()
      expect(result?.canEditChoice).toBeUndefined()
      expect(result?.courtContactInfo).toBeUndefined()
    })
  })

  describe('postAppealSummonsChoice', () => {
    it('sends the choice and lawyer and maps the response', async () => {
      api.patchAppealSummons.mockResolvedValue(appealSummonsResponse())

      const result = await service.postAppealSummonsChoice(
        user,
        {
          caseId: 'case-1',
          choice: AppealSummonsChoice.CHOOSE,
          lawyersNationalId: '1111111111',
        },
        'is',
      )

      expect(api.patchAppealSummons).toHaveBeenCalledWith(
        {
          caseId: 'case-1',
          updateAppealSummonsDto: {
            defenderChoice: UpdateAppealSummonsDtoDefenderChoiceEnum.CHOOSE,
            defenderNationalId: '1111111111',
          },
          locale: 'is',
        },
        user,
      )
      expect(result?.choice).toBe(AppealSummonsChoice.CHOOSE)
    })

    it('sends a waiver without a lawyer', async () => {
      api.patchAppealSummons.mockResolvedValue(appealSummonsResponse())

      await service.postAppealSummonsChoice(
        user,
        { caseId: 'case-1', choice: AppealSummonsChoice.WAIVE },
        'is',
      )

      expect(api.patchAppealSummons).toHaveBeenCalledWith(
        {
          caseId: 'case-1',
          updateAppealSummonsDto: {
            defenderChoice: UpdateAppealSummonsDtoDefenderChoiceEnum.WAIVE,
            defenderNationalId: undefined,
          },
          locale: 'is',
        },
        user,
      )
    })

    it('returns null when the client returns nothing', async () => {
      api.patchAppealSummons.mockResolvedValue(
        null as unknown as AppealSummonsResponse,
      )

      expect(
        await service.postAppealSummonsChoice(
          user,
          { caseId: 'case-1', choice: AppealSummonsChoice.WAIVE },
          'is',
        ),
      ).toBeNull()
    })
  })

  describe('getVerdict', () => {
    it('returns null when the client returns nothing', async () => {
      api.getAppealVerdict.mockResolvedValue(
        null as unknown as AppealVerdictResponse,
      )

      expect(await service.getVerdict(user, 'case-1', 'is')).toBeNull()
    })

    it('maps the appeal verdict response', async () => {
      api.getAppealVerdict.mockResolvedValue(appealVerdictResponse())

      const result = await service.getVerdict(user, 'case-1', 'is')

      expect(api.getAppealVerdict).toHaveBeenCalledWith('case-1', user, 'is')
      expect(result).toEqual({
        id: 'case-1-court-of-appeals-is',
        cacheId: 'case-1-court-of-appeals-is',
        caseId: 'case-1',
        title: 'Dómur Landsréttar',
        subtitle: '',
        appealDecision: AppealDecision.NO_ANSWER,
        canAppeal: true,
        groups: [
          {
            label: 'Dómur Landsréttar',
            items: [
              {
                label: 'Málsnúmer',
                value: '58/2025',
                type: ItemType.Text,
                linkType: undefined,
              },
            ],
          },
          {
            label: 'Áfrýjun',
            items: [
              {
                label: 'Ég tek frest',
                value: 'POSTPONE',
                type: ItemType.RadioButton,
                linkType: undefined,
              },
              {
                label: 'Ég uni dómnum',
                value: 'ACCEPT',
                type: ItemType.RadioButton,
                linkType: undefined,
              },
            ],
          },
        ],
      })
    })

    it('cannot appeal when there are no radio buttons and keeps the recorded decision', async () => {
      api.getAppealVerdict.mockResolvedValue(
        appealVerdictResponse({
          subtitle: 'Birt 1. desember',
          appealDecision: 'ACCEPT',
          groups: [appealVerdictResponse().groups[0]],
        }),
      )

      const result = await service.getVerdict(user, 'case-1', 'is')

      expect(result?.canAppeal).toBe(false)
      expect(result?.appealDecision).toBe(AppealDecision.ACCEPT)
      expect(result?.subtitle).toBe('Birt 1. desember')
    })
  })

  describe('postVerdictAppealDecision', () => {
    it('sends the decision and maps the response', async () => {
      api.patchAppealVerdict.mockResolvedValue(
        appealVerdictResponse({ appealDecision: 'POSTPONE' }),
      )

      const result = await service.postVerdictAppealDecision(
        user,
        { caseId: 'case-1', choice: AppealDecision.POSTPONE },
        'en',
      )

      expect(api.patchAppealVerdict).toHaveBeenCalledWith(
        'case-1',
        user,
        'en',
        UpdateVerdictAppealDecisionDtoVerdictAppealDecisionEnum.POSTPONE,
      )
      expect(result?.id).toBe('case-1-court-of-appeals-en')
      expect(result?.cacheId).toBe('case-1-court-of-appeals-en')
      expect(result?.appealDecision).toBe(AppealDecision.POSTPONE)
      expect(result?.canAppeal).toBe(true)
    })

    it('passes client errors on', async () => {
      api.patchAppealVerdict.mockRejectedValue(new Error('Deadline passed'))

      await expect(
        service.postVerdictAppealDecision(
          user,
          { caseId: 'case-1', choice: AppealDecision.ACCEPT },
          'is',
        ),
      ).rejects.toThrow('Deadline passed')
    })

    it('returns null when the client returns nothing', async () => {
      api.patchAppealVerdict.mockResolvedValue(
        null as unknown as AppealVerdictResponse,
      )

      expect(
        await service.postVerdictAppealDecision(
          user,
          { caseId: 'case-1', choice: AppealDecision.ACCEPT },
          'is',
        ),
      ).toBeNull()
    })
  })
})
