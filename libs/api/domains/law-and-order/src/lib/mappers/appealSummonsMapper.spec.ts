import type { FormatMessage } from '@island.is/cms-translations'
import {
  AppealSummonsChoice,
  AppealSummonsRole,
} from '../models/law-and-order/appealSummons.model'
import { m } from '../messages'
import { mapAppealSummonsChoices } from './appealSummonsMapper'

const formatMessage: FormatMessage = (descriptor) =>
  typeof descriptor === 'string' ? descriptor : String(descriptor.id)

describe('mapAppealSummonsChoices', () => {
  it('returns the defender choices for a defendant', () => {
    expect(
      mapAppealSummonsChoices(AppealSummonsRole.DEFENDANT, formatMessage, 'is'),
    ).toEqual([
      {
        cacheId: `${AppealSummonsRole.DEFENDANT}-${AppealSummonsChoice.WAIVE}-is`,
        id: AppealSummonsChoice.WAIVE,
        label: m.appealSummonsWaiveDefender.id,
      },
      {
        cacheId: `${AppealSummonsRole.DEFENDANT}-${AppealSummonsChoice.CHOOSE}-is`,
        id: AppealSummonsChoice.CHOOSE,
        label: m.appealSummonsChooseDefender.id,
      },
    ])
  })

  it('returns the legal representative choices for a civil claimant', () => {
    expect(
      mapAppealSummonsChoices(
        AppealSummonsRole.CIVIL_CLAIMANT,
        formatMessage,
        'en',
      ),
    ).toEqual([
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
