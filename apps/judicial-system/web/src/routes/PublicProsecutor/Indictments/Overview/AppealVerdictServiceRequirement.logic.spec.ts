import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import type {
  AppealVerdict,
  Defendant,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  AppealEventType,
  InformationForDefendant,
  ServiceRequirement,
  UserRole,
  VerdictServiceStatus,
} from '@island.is/judicial-system-web/src/graphql/schema'

import {
  applyAppealVerdictUpdate,
  getAppealVerdict,
  getAppealVerdictDefendantIdsToServe,
  getAppealVerdictDefendants,
  getAppealVerdictServiceBanners,
  hasAppealVerdictAwaitingServiceStatus,
  hasAppealVerdictServiceDecisionBeenConfirmed,
  restoreAppealVerdict,
} from './AppealVerdictServiceRequirement.logic'

const makeDefendant = (
  appealVerdict?: Partial<AppealVerdict>,
): Pick<Defendant, 'id' | 'name' | 'appealVerdicts'> => ({
  id: 'defendant-id',
  name: 'Jón Jónsson',
  appealVerdicts: appealVerdict
    ? [{ id: 'verdict-id', ...appealVerdict }]
    : undefined,
})

describe('getAppealVerdictDefendants', () => {
  const created = '2026-08-16T13:34:00.000Z'
  const appealed = {
    id: 'appealed-id',
    eventType: AppealEventType.APPEALED,
    userRole: UserRole.DEFENDER,
    defendantId: 'defendant-id',
    created,
  }
  const withdrawn = {
    id: 'withdrawn-id',
    eventType: AppealEventType.APPEAL_WITHDRAWN,
    userRole: UserRole.DEFENDER,
    defendantId: 'defendant-id',
    created,
  }
  const defendants = [
    { id: 'defendant-id', name: 'Jón Jónsson' },
    { id: 'other-defendant-id', name: 'Anna Önnudóttir' },
  ]

  it('returns only the defendants with a standing verdict appeal', () => {
    expect(
      getAppealVerdictDefendants({
        defendants,
        verdictAppealCase: {
          id: 'appeal-case-id',
          appealEventLogs: [appealed],
        },
      }),
    ).toEqual([defendants[0]])
  })

  it.each([
    ['the appeal is first', [appealed, withdrawn]],
    ['the withdrawal is first', [withdrawn, appealed]],
  ])(
    'leaves out a defendant whose appeal and withdrawal share a timestamp when %s',
    (_, appealEventLogs) => {
      expect(
        getAppealVerdictDefendants({
          defendants,
          verdictAppealCase: { id: 'appeal-case-id', appealEventLogs },
        }),
      ).toEqual([])
    },
  )
})

describe('restoreAppealVerdict', () => {
  it('puts the previous row back after a failed optimistic save', () => {
    const previous: AppealVerdict = {
      id: 'verdict-id',
      defendantId: 'defendant-id',
      serviceRequirement: ServiceRequirement.REQUIRED,
    }
    const workingCase = {
      id: 'case-id',
      defendants: [
        makeDefendant({
          id: 'verdict-id',
          serviceRequirement: ServiceRequirement.NOT_REQUIRED,
        }),
      ],
    } as WorkingCase

    const restored = restoreAppealVerdict(workingCase, 'defendant-id', previous)

    expect(
      getAppealVerdict(restored.defendants?.[0] as Defendant),
    ).toMatchObject({
      id: 'verdict-id',
      serviceRequirement: ServiceRequirement.REQUIRED,
    })
  })

  it('keeps the acquittal flag of the row on screen', () => {
    const previous: AppealVerdict = {
      id: 'verdict-id',
      defendantId: 'defendant-id',
      serviceRequirement: ServiceRequirement.REQUIRED,
      isAcquittedByPublicProsecutionOffice: false,
    }
    const workingCase = {
      id: 'case-id',
      defendants: [
        makeDefendant({
          serviceRequirement: ServiceRequirement.NOT_REQUIRED,
          isAcquittedByPublicProsecutionOffice: true,
        }),
      ],
    } as WorkingCase

    const restored = restoreAppealVerdict(workingCase, 'defendant-id', previous)

    expect(
      getAppealVerdict(restored.defendants?.[0] as Defendant),
    ).toMatchObject({
      serviceRequirement: ServiceRequirement.REQUIRED,
      isAcquittedByPublicProsecutionOffice: true,
    })
  })

  it('clears the row when there was no previous verdict', () => {
    const workingCase = {
      id: 'case-id',
      defendants: [
        makeDefendant({
          id: 'verdict-id',
          serviceRequirement: ServiceRequirement.REQUIRED,
        }),
      ],
    } as WorkingCase

    const restored = restoreAppealVerdict(
      workingCase,
      'defendant-id',
      undefined,
    )

    expect(
      getAppealVerdict(restored.defendants?.[0] as Defendant),
    ).toBeUndefined()
  })
})

describe('applyAppealVerdictUpdate', () => {
  const workingCase = {
    id: 'case-id',
    defendants: [makeDefendant()],
  } as WorkingCase

  it('optimistically sets serviceRequirement before the server responds', () => {
    const updated = applyAppealVerdictUpdate(workingCase, {
      defendantId: 'defendant-id',
      serviceRequirement: ServiceRequirement.REQUIRED,
    })

    expect(
      getAppealVerdict(updated.defendants?.[0] as Defendant),
    ).toMatchObject({
      defendantId: 'defendant-id',
      serviceRequirement: ServiceRequirement.REQUIRED,
      appealDecision: null,
    })
  })

  it('keeps information checkboxes when only that field is patched', () => {
    const withRequired = {
      ...workingCase,
      defendants: [
        makeDefendant({
          id: 'verdict-id',
          serviceRequirement: ServiceRequirement.REQUIRED,
          serviceInformationForDefendant: [],
        }),
      ],
    } as WorkingCase

    const updated = applyAppealVerdictUpdate(withRequired, {
      defendantId: 'defendant-id',
      serviceInformationForDefendant: [InformationForDefendant.FINES_AND_COSTS],
    })

    expect(
      getAppealVerdict(updated.defendants?.[0] as Defendant)
        ?.serviceInformationForDefendant,
    ).toEqual([InformationForDefendant.FINES_AND_COSTS])
  })

  it('clears the send stamp when correcting away from REQUIRED', () => {
    const withSent = {
      ...workingCase,
      defendants: [
        makeDefendant({
          id: 'verdict-id',
          serviceRequirement: ServiceRequirement.REQUIRED,
          sentToServiceDate: '2026-06-01T10:00:00.000Z',
        }),
      ],
    } as WorkingCase

    const updated = applyAppealVerdictUpdate(withSent, {
      defendantId: 'defendant-id',
      serviceRequirement: ServiceRequirement.NOT_REQUIRED,
    })

    expect(
      getAppealVerdict(updated.defendants?.[0] as Defendant),
    ).toMatchObject({
      serviceRequirement: ServiceRequirement.NOT_REQUIRED,
      sentToServiceDate: null,
      serviceInformationForDefendant: null,
    })
  })
})

describe('getAppealVerdictServiceBanners', () => {
  it('returns nothing when the verdict has not been sent', () => {
    expect(
      getAppealVerdictServiceBanners([
        makeDefendant({ serviceRequirement: ServiceRequirement.REQUIRED }),
        makeDefendant(),
      ]),
    ).toEqual([])
  })

  it('returns nothing when service is not required', () => {
    expect(
      getAppealVerdictServiceBanners([
        makeDefendant({
          serviceRequirement: ServiceRequirement.NOT_REQUIRED,
          externalPoliceDocumentId: 'doc',
          sentToServiceDate: '2026-06-01T10:00:00.000Z',
        }),
      ]),
    ).toEqual([])
  })

  it('shows an info banner while the verdict is in the service process', () => {
    const banners = getAppealVerdictServiceBanners([
      makeDefendant({
        serviceRequirement: ServiceRequirement.REQUIRED,
        externalPoliceDocumentId: 'doc',
        sentToServiceDate: '2026-06-01T10:00:00.000Z',
      }),
    ])

    expect(banners).toHaveLength(1)
    expect(banners[0]).toMatchObject({
      type: 'info',
      title: 'Dómur Landsréttar í birtingarferli - Jón Jónsson',
    })
    expect(banners[0].message).toContain('Dómur fór í birtingu 01.06.2026')
  })

  it('shows a success banner when the verdict has been served', () => {
    const banners = getAppealVerdictServiceBanners([
      makeDefendant({
        serviceRequirement: ServiceRequirement.REQUIRED,
        externalPoliceDocumentId: 'doc',
        sentToServiceDate: '2026-06-01T10:00:00.000Z',
        serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
        serviceDate: '2026-06-02T10:00:00.000Z',
      }),
    ])

    expect(banners).toHaveLength(1)
    expect(banners[0]).toMatchObject({
      type: 'success',
      title: 'Dómur Landsréttar birtur - Jón Jónsson',
    })
    expect(banners[0].message).toContain('Birt 02.06.2026')
  })

  it('shows the legal paper wording for publication in the Lögbirtingablað', () => {
    const [banner] = getAppealVerdictServiceBanners([
      makeDefendant({
        serviceRequirement: ServiceRequirement.REQUIRED,
        externalPoliceDocumentId: 'doc',
        serviceStatus: VerdictServiceStatus.LEGAL_PAPER,
        serviceDate: '2026-06-02T10:00:00.000Z',
      }),
    ])

    expect(banner).toMatchObject({
      type: 'success',
      title: 'Dómur Landsréttar birtur í Lögbirtingablaðinu - Jón Jónsson',
      message: 'Birt 02.06.2026',
    })
  })

  it('shows an error banner with the comment when service failed', () => {
    const [banner] = getAppealVerdictServiceBanners([
      makeDefendant({
        serviceRequirement: ServiceRequirement.REQUIRED,
        externalPoliceDocumentId: 'doc',
        sentToServiceDate: '2026-06-01T10:00:00.000Z',
        serviceStatus: VerdictServiceStatus.FAILED,
        comment: 'Fannst ekki',
      }),
    ])

    expect(banner).toMatchObject({
      type: 'error',
      title: 'Birting dóms Landsréttar mistókst - Jón Jónsson',
      message: 'Fannst ekki',
    })
  })
})

describe('hasAppealVerdictServiceDecisionBeenConfirmed', () => {
  it('is true only when every defendant has a confirmation stamp', () => {
    expect(
      hasAppealVerdictServiceDecisionBeenConfirmed([
        {
          id: 'a',
          appealVerdicts: [
            {
              id: 'va',
              serviceRequirement: ServiceRequirement.NOT_REQUIRED,
              serviceDecisionConfirmedDate: '2026-06-01T10:00:00.000Z',
            },
          ],
        },
        {
          id: 'b',
          appealVerdicts: [
            {
              id: 'vb',
              serviceRequirement: ServiceRequirement.REQUIRED,
            },
          ],
        },
      ] as Defendant[]),
    ).toBe(false)

    expect(
      hasAppealVerdictServiceDecisionBeenConfirmed([
        {
          id: 'a',
          appealVerdicts: [
            {
              id: 'va',
              serviceRequirement: ServiceRequirement.NOT_REQUIRED,
              serviceDecisionConfirmedDate: '2026-06-01T10:00:00.000Z',
            },
          ],
        },
        {
          id: 'b',
          appealVerdicts: [
            {
              id: 'vb',
              serviceRequirement: ServiceRequirement.REQUIRED,
              serviceDecisionConfirmedDate: '2026-06-01T10:00:00.000Z',
            },
          ],
        },
      ] as Defendant[]),
    ).toBe(true)
  })
})

describe('getAppealVerdictDefendantIdsToServe', () => {
  it('skips REQUIRED rows that already have a send stamp', () => {
    expect(
      getAppealVerdictDefendantIdsToServe([
        {
          id: 'a',
          appealVerdicts: [
            {
              id: 'va',
              serviceRequirement: ServiceRequirement.REQUIRED,
              sentToServiceDate: '2026-06-01T10:00:00.000Z',
            },
          ],
        },
        {
          id: 'b',
          appealVerdicts: [
            {
              id: 'vb',
              serviceRequirement: ServiceRequirement.REQUIRED,
            },
          ],
        },
      ] as Defendant[]),
    ).toEqual(['b'])
  })
})

describe('hasAppealVerdictAwaitingServiceStatus', () => {
  it('is true when the police hold the document and no status is known', () => {
    expect(
      hasAppealVerdictAwaitingServiceStatus([
        makeDefendant({ externalPoliceDocumentId: 'doc' }),
      ]),
    ).toBe(true)
  })

  it('is false when a status is known, nothing was sent or no defendants exist', () => {
    expect(
      hasAppealVerdictAwaitingServiceStatus([
        makeDefendant({
          externalPoliceDocumentId: 'doc',
          serviceStatus: VerdictServiceStatus.IN_PERSON,
        }),
        makeDefendant({ serviceRequirement: ServiceRequirement.REQUIRED }),
        makeDefendant(),
      ]),
    ).toBe(false)
    expect(hasAppealVerdictAwaitingServiceStatus(undefined)).toBe(false)
  })
})
