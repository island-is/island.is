import {
  DefenderInfoDefenderChoiceEnum,
  ItemsLinkTypeEnum,
  ItemsTypeEnum,
  SubpoenaDataDefaultDefenderChoiceEnum,
  UpdateSubpoenaDtoDefenderChoiceEnum,
  UpdateVerdictAppealDecisionDtoVerdictAppealDecisionEnum,
} from '@island.is/clients/judicial-system-sp'
import { DefenseChoiceEnum } from '../models/law-and-order/defenseChoiceEnum.model'
import { ItemType, LinkType } from '../models/law-and-order/item.model'
import { AppealDecision } from '../models/law-and-order/verdict.model'
import {
  mapAppealDecision,
  mapAppealDecisionReverse,
  mapDefenseChoice,
  mapDefenseChoiceForSummon,
  mapDefenseChoiceForSummonDefaultChoice,
  mapItemTypes,
  mapLinkTypes,
} from './defenseChoiceMapper'

describe('defenseChoiceMapper', () => {
  describe('mapDefenseChoice', () => {
    it.each([
      [DefenseChoiceEnum.CHOOSE, UpdateSubpoenaDtoDefenderChoiceEnum.CHOOSE],
      [DefenseChoiceEnum.WAIVE, UpdateSubpoenaDtoDefenderChoiceEnum.WAIVE],
      [DefenseChoiceEnum.DELAY, UpdateSubpoenaDtoDefenderChoiceEnum.DELAY],
      [
        DefenseChoiceEnum.DELEGATE,
        UpdateSubpoenaDtoDefenderChoiceEnum.DELEGATE,
      ],
    ])('maps %s to %s', (choice, expected) => {
      expect(mapDefenseChoice(choice)).toBe(expected)
    })

    it('falls back to DELAY for an unknown choice', () => {
      expect(mapDefenseChoice('UNKNOWN' as DefenseChoiceEnum)).toBe(
        UpdateSubpoenaDtoDefenderChoiceEnum.DELAY,
      )
    })
  })

  describe('mapDefenseChoiceForSummon', () => {
    it.each([
      [DefenderInfoDefenderChoiceEnum.CHOOSE, DefenseChoiceEnum.CHOOSE],
      [DefenderInfoDefenderChoiceEnum.WAIVE, DefenseChoiceEnum.WAIVE],
      [DefenderInfoDefenderChoiceEnum.DELAY, DefenseChoiceEnum.DELAY],
      [DefenderInfoDefenderChoiceEnum.DELEGATE, DefenseChoiceEnum.DELEGATE],
    ])('maps %s to %s', (choice, expected) => {
      expect(mapDefenseChoiceForSummon(choice)).toBe(expected)
    })

    it('falls back to DELAY when no choice has been made', () => {
      expect(mapDefenseChoiceForSummon(undefined)).toBe(DefenseChoiceEnum.DELAY)
    })
  })

  describe('mapDefenseChoiceForSummonDefaultChoice', () => {
    it.each([
      [SubpoenaDataDefaultDefenderChoiceEnum.CHOOSE, DefenseChoiceEnum.CHOOSE],
      [SubpoenaDataDefaultDefenderChoiceEnum.WAIVE, DefenseChoiceEnum.WAIVE],
      [SubpoenaDataDefaultDefenderChoiceEnum.DELAY, DefenseChoiceEnum.DELAY],
      [
        SubpoenaDataDefaultDefenderChoiceEnum.DELEGATE,
        DefenseChoiceEnum.DELEGATE,
      ],
    ])('maps %s to %s', (choice, expected) => {
      expect(mapDefenseChoiceForSummonDefaultChoice(choice)).toBe(expected)
    })

    it('falls back to DELAY when there is no default choice', () => {
      expect(mapDefenseChoiceForSummonDefaultChoice(undefined)).toBe(
        DefenseChoiceEnum.DELAY,
      )
    })
  })

  describe('mapAppealDecision', () => {
    it.each([
      ['ACCEPT', AppealDecision.ACCEPT],
      ['POSTPONE', AppealDecision.POSTPONE],
      [undefined, AppealDecision.NO_ANSWER],
      ['SOMETHING_ELSE', AppealDecision.NO_ANSWER],
    ])('maps %s to %s', (decision, expected) => {
      expect(mapAppealDecision(decision)).toBe(expected)
    })
  })

  describe('mapAppealDecisionReverse', () => {
    it.each([
      [
        AppealDecision.ACCEPT,
        UpdateVerdictAppealDecisionDtoVerdictAppealDecisionEnum.ACCEPT,
      ],
      [
        AppealDecision.POSTPONE,
        UpdateVerdictAppealDecisionDtoVerdictAppealDecisionEnum.POSTPONE,
      ],
      [
        AppealDecision.NO_ANSWER,
        UpdateVerdictAppealDecisionDtoVerdictAppealDecisionEnum.POSTPONE,
      ],
      [
        undefined,
        UpdateVerdictAppealDecisionDtoVerdictAppealDecisionEnum.POSTPONE,
      ],
    ])('maps %s to %s', (decision, expected) => {
      expect(mapAppealDecisionReverse(decision)).toBe(expected)
    })
  })

  describe('mapItemTypes', () => {
    it.each([
      [ItemsTypeEnum.RichText, ItemType.RichText],
      [ItemsTypeEnum.Accordion, ItemType.Accordion],
      [ItemsTypeEnum.Text, ItemType.Text],
      [ItemsTypeEnum.RadioButton, ItemType.RadioButton],
      ['UNKNOWN' as ItemsTypeEnum, undefined],
    ])('maps %s to %s', (type, expected) => {
      expect(mapItemTypes(type)).toBe(expected)
    })
  })

  describe('mapLinkTypes', () => {
    it.each([
      [ItemsLinkTypeEnum.Email, LinkType.Email],
      [ItemsLinkTypeEnum.Tel, LinkType.Tel],
      ['UNKNOWN' as ItemsLinkTypeEnum, undefined],
    ])('maps %s to %s', (type, expected) => {
      expect(mapLinkTypes(type)).toBe(expected)
    })
  })
})
