import type { User } from '@island.is/auth-nest-tools'
import {
  AlertMessageTypeEnum,
  CaseResponse,
  DefenderInfoDefenderChoiceEnum,
  ItemsLinkTypeEnum,
  ItemsTypeEnum,
  JudicialSystemSPClientService,
  SubpoenaDataDefaultDefenderChoiceEnum,
  SubpoenaResponse,
  UpdateSubpoenaDtoDefenderChoiceEnum,
  UpdateVerdictAppealDecisionDtoVerdictAppealDecisionEnum,
  VerdictResponse,
} from '@island.is/clients/judicial-system-sp'
import { IntlService } from '@island.is/cms-translations'
import { DefenseChoices } from '../mappers'
import { DefenseChoiceEnum } from '../models/law-and-order/defenseChoiceEnum.model'
import { ItemType, LinkType } from '../models/law-and-order/item.model'
import { AppealDecision } from '../models/law-and-order/verdict.model'
import { LawAndOrderService } from './law-and-order.service'

const user = { nationalId: '0101302989' } as User

const formatMessage = (descriptor: string | { id: string }) =>
  typeof descriptor === 'string' ? descriptor : descriptor.id

const groups = [
  {
    label: 'Upplýsingar',
    items: [
      {
        label: 'Netfang',
        value: 'domur@domstolar.is',
        type: ItemsTypeEnum.Text,
        linkType: ItemsLinkTypeEnum.Email,
      },
    ],
  },
]

const subpoenaResponse = {
  caseId: 'case-1',
  data: {
    title: 'Fyrirkall',
    subtitle: 'S-1/2026',
    subpoenaInfoText: 'Upplýsingar um fyrirkall',
    subpoenaNotificationDeadline: 'Frestur',
    groups,
    alerts: [{ type: AlertMessageTypeEnum.Success, message: 'Val skráð' }],
    hasBeenServed: true,
    hasChosenDefender: true,
    defaultDefenderChoice: SubpoenaDataDefaultDefenderChoiceEnum.WAIVE,
  },
  defenderInfo: {
    defenderChoice: DefenderInfoDefenderChoiceEnum.CHOOSE,
    defenderName: 'Jón Jónsson',
    canEdit: false,
    courtContactInfo: 'Hafið samband við dóminn',
  },
} as unknown as SubpoenaResponse

const verdictGroups = (withRadioButton: boolean) => [
  {
    label: 'Afstaða til dóms',
    items: [
      {
        label: 'Una dómi',
        value: 'ACCEPT',
        type: withRadioButton ? ItemsTypeEnum.RadioButton : ItemsTypeEnum.Text,
        linkType: ItemsLinkTypeEnum.Tel,
      },
    ],
  },
]

const verdictResponse = (withRadioButton = true) =>
  ({
    caseId: 'case-1',
    title: 'Dómur',
    subtitle: 'S-1/2026',
    groups: verdictGroups(withRadioButton),
    appealDecision: 'ACCEPT',
  } as unknown as VerdictResponse)

describe('LawAndOrderService', () => {
  let api: jest.Mocked<
    Pick<
      JudicialSystemSPClientService,
      | 'getCase'
      | 'getSummon'
      | 'getLawyers'
      | 'getVerdict'
      | 'patchVerdict'
      | 'patchSummon'
    >
  >
  let service: LawAndOrderService

  beforeEach(() => {
    api = {
      getCase: jest.fn(),
      getSummon: jest.fn(),
      getLawyers: jest.fn(),
      getVerdict: jest.fn(),
      patchVerdict: jest.fn(),
      patchSummon: jest.fn(),
    }
    const intlService = {
      useIntl: jest.fn().mockResolvedValue({ formatMessage }),
    }
    service = new LawAndOrderService(
      api as unknown as JudicialSystemSPClientService,
      intlService as unknown as IntlService,
    )
  })

  describe('getCourtCase', () => {
    it('passes on the served, appeal summons and appeal verdict flags', async () => {
      api.getCase.mockResolvedValue({
        caseId: 'case-1',
        data: {
          caseNumber: 'S-1/2026',
          hasBeenServed: true,
          hasRuling: true,
          hasRulingBeenServed: false,
          hasAppealSummons: true,
          hasAppealSummonsBeenServed: true,
          hasAppealVerdict: true,
          hasAppealVerdictBeenServed: false,
          groups: [],
        },
      } as unknown as CaseResponse)

      const result = await service.getCourtCase(user, 'case-1', 'is')

      expect(api.getCase).toHaveBeenCalledWith('case-1', user, 'is')
      expect(result.data).toEqual(
        expect.objectContaining({
          id: 'case-1',
          hasSubpoenaBeenServed: true,
          hasVerdict: true,
          hasVerdictBeenServed: false,
          hasAppealSummons: true,
          hasAppealSummonsBeenServed: true,
          hasAppealVerdict: true,
          hasAppealVerdictBeenServed: false,
        }),
      )
    })
  })

  describe('getSummon', () => {
    it('returns null when the client returns nothing', async () => {
      api.getSummon.mockResolvedValue(null as unknown as SubpoenaResponse)

      expect(await service.getSummon(user, 'case-1', 'is')).toBeNull()
    })

    it('maps the subpoena response', async () => {
      api.getSummon.mockResolvedValue(subpoenaResponse)

      const result = await service.getSummon(user, 'case-1', 'is')

      expect(api.getSummon).toHaveBeenCalledWith('case-1', user, 'is')
      expect(result).toEqual({
        data: {
          cacheId: 'case-1is',
          id: 'case-1',
          hasBeenServed: true,
          chosenDefender: `${formatMessage(
            DefenseChoices.CHOOSE.message,
          )}, Jón Jónsson`,
          defenderChoice: DefenseChoiceEnum.CHOOSE,
          defaultChoice: DefenseChoiceEnum.WAIVE,
          hasChosen: true,
          canEditDefenderChoice: false,
          groups: [
            {
              label: 'Upplýsingar',
              items: [
                {
                  label: 'Netfang',
                  value: 'domur@domstolar.is',
                  type: ItemType.Text,
                  linkType: LinkType.Email,
                },
              ],
            },
          ],
          courtContactInfo: 'Hafið samband við dóminn',
        },
        actions: undefined,
        texts: {
          confirmation: 'Val skráð',
          description: 'S-1/2026',
          information: 'Upplýsingar um fyrirkall',
          deadline: 'Frestur',
        },
      })
    })
  })

  describe('getLawyers', () => {
    it('maps lawyers and returns the four defense choices', async () => {
      api.getLawyers.mockResolvedValue([
        { nationalId: '1111111119', name: 'Anna', practice: 'Lögstofan' },
      ])

      const result = await service.getLawyers(user, 'is')

      expect(result.lawyers).toEqual([
        { title: 'Anna, Lögstofan', nationalId: '1111111119' },
      ])
      expect(result.choices).toEqual(
        Object.values(DefenseChoiceEnum).map((code) => ({
          cacheId: `${code}is`,
          id: code,
          label: formatMessage(DefenseChoices[code].message),
        })),
      )
    })
  })

  describe('postDefenseChoice', () => {
    it('returns null without calling the client when no choice is given', async () => {
      const result = await service.postDefenseChoice(
        user,
        { caseId: 'case-1' } as never,
        'is',
      )

      expect(result).toBeNull()
      expect(api.patchSummon).not.toHaveBeenCalled()
    })

    it('sends the mapped choice and lawyer to the client', async () => {
      await service.postDefenseChoice(
        user,
        {
          caseId: 'case-1',
          choice: DefenseChoiceEnum.CHOOSE,
          lawyersNationalId: '1111111119',
        },
        'is',
      )

      expect(api.patchSummon).toHaveBeenCalledWith(
        {
          caseId: 'case-1',
          updateSubpoenaDto: {
            defenderChoice: UpdateSubpoenaDtoDefenderChoiceEnum.CHOOSE,
            defenderNationalId: '1111111119',
          },
          locale: 'is',
        },
        user,
      )
    })
  })

  describe('getVerdict', () => {
    it('returns null when the client returns nothing', async () => {
      api.getVerdict.mockResolvedValue(null as unknown as VerdictResponse)

      expect(await service.getVerdict(user, 'case-1', 'is')).toBeNull()
    })

    it('maps the verdict and allows appeal when a radio button is present', async () => {
      api.getVerdict.mockResolvedValue(verdictResponse(true))

      const result = await service.getVerdict(user, 'case-1', 'is')

      expect(api.getVerdict).toHaveBeenCalledWith('case-1', user, 'is')
      expect(result).toEqual({
        id: 'case-1-is',
        cacheId: 'case-1-is',
        caseId: 'case-1',
        title: 'Dómur',
        subtitle: 'S-1/2026',
        appealDecision: AppealDecision.ACCEPT,
        canAppeal: true,
        groups: [
          {
            label: 'Afstaða til dóms',
            items: [
              {
                label: 'Una dómi',
                value: 'ACCEPT',
                type: ItemType.RadioButton,
                linkType: LinkType.Tel,
              },
            ],
          },
        ],
      })
    })

    it('does not allow appeal when there is no radio button', async () => {
      api.getVerdict.mockResolvedValue(verdictResponse(false))

      const result = await service.getVerdict(user, 'case-1', 'is')

      expect(result?.canAppeal).toBe(false)
    })
  })

  describe('postVerdictAppealDecision', () => {
    it('returns null without calling the client when no choice is given', async () => {
      const result = await service.postVerdictAppealDecision(
        user,
        { caseId: 'case-1' } as never,
        'is',
      )

      expect(result).toBeNull()
      expect(api.patchVerdict).not.toHaveBeenCalled()
    })

    it('returns null when the client throws', async () => {
      api.patchVerdict.mockRejectedValue(new Error('Bad gateway'))

      const result = await service.postVerdictAppealDecision(
        user,
        { caseId: 'case-1', choice: AppealDecision.ACCEPT },
        'is',
      )

      expect(result).toBeNull()
    })

    it('sends the mapped decision and maps the response', async () => {
      api.patchVerdict.mockResolvedValue(verdictResponse(false))

      const result = await service.postVerdictAppealDecision(
        user,
        { caseId: 'case-1', choice: AppealDecision.ACCEPT },
        'is',
      )

      expect(api.patchVerdict).toHaveBeenCalledWith(
        'case-1',
        user,
        'is',
        UpdateVerdictAppealDecisionDtoVerdictAppealDecisionEnum.ACCEPT,
      )
      expect(result).toEqual({
        id: 'case-1-is',
        cacheId: 'case-1-is',
        caseId: 'case-1',
        title: 'Dómur',
        canAppeal: false,
        appealDecision: AppealDecision.ACCEPT,
      })
    })
  })
})
