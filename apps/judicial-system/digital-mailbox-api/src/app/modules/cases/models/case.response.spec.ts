import {
  Institution,
  User,
  UserRole,
  VerdictServiceStatus,
} from '@island.is/judicial-system/types'

import { InternalCaseResponse } from './internal/internalCase.response'
import { CaseResponse } from './case.response'

const court = { name: 'Héraðsdómur Reykjavíkur' } as Institution
const prosecutorsOffice = {
  name: 'Lögreglustjórinn á Suðurnesjum',
} as Institution
const prosecutor = { name: 'Sigríður Saksóknari' } as User

const internalCase = (judge: User | null): InternalCaseResponse => ({
  id: 'case-id',
  courtCaseNumber: 'S-1234/2026',
  defendants: [],
  court,
  judge,
  prosecutorsOffice,
  prosecutor,
})

const informationItems = (response: CaseResponse) =>
  response.data.groups.find((group) => group.label === 'Málsupplýsingar')
    ?.items ?? []

describe('CaseResponse.fromInternalCaseResponse', () => {
  it('shows the judge when one is assigned', () => {
    const judge = {
      name: 'Dómhildur Dómari',
      role: UserRole.DISTRICT_COURT_JUDGE,
    } as User

    const response = CaseResponse.fromInternalCaseResponse(
      internalCase(judge),
      'is',
    )

    expect(informationItems(response)).toContainEqual({
      label: 'Dómari',
      value: 'Dómhildur Dómari',
    })
  })

  it('labels an assistant judge as such', () => {
    const judge = {
      name: 'Aðalheiður Aðstoðarmaður',
      role: UserRole.DISTRICT_COURT_ASSISTANT,
    } as User

    const response = CaseResponse.fromInternalCaseResponse(
      internalCase(judge),
      'is',
    )

    expect(informationItems(response)).toContainEqual({
      label: 'Aðstoðarmaður dómara',
      value: 'Aðalheiður Aðstoðarmaður',
    })
  })

  it('marks the judge as not registered when the case has none', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      internalCase(null),
      'is',
    )

    expect(informationItems(response)).toContainEqual({
      label: 'Dómari',
      value: 'Ekki skráð',
    })
  })

  it('flags a served appeal summons for a defendant mailbox read', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      {
        ...internalCase(null),
        defendants: [
          {
            id: 'defendant-id',
            nationalId: '0000000000',
            name: 'Gervimaður',
          },
        ],
        verdictAppealCase: {
          id: 'appeal-case-id',
          appealCaseNumber: '1/2026',
          appealSummonses: [
            {
              id: 'summons-id',
              created: new Date('2026-01-01'),
              services: [
                {
                  id: 'defendant-service-id',
                  created: new Date('2026-01-02'),
                  defendantId: 'defendant-id',
                  sentToServiceDate: new Date('2026-01-02'),
                  externalPoliceDocumentId: 'police-doc-id',
                  serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
                },
              ],
            },
          ],
        },
      },
      'is',
    )

    expect(response.data.hasAppealSummons).toBe(true)
    expect(response.data.hasAppealSummonsBeenServed).toBe(true)
    expect(response.data.groups[0]?.label).toBe('Varnaraðili')
  })

  it('does not flag civil-claimant summons on a defendant mailbox read', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      {
        ...internalCase(null),
        defendants: [
          {
            id: 'defendant-id',
            nationalId: '0000000000',
            name: 'Gervimaður',
          },
        ],
        verdictAppealCase: {
          id: 'appeal-case-id',
          appealCaseNumber: '1/2026',
          appealSummonses: [
            {
              id: 'summons-id',
              created: new Date('2026-01-01'),
              services: [
                {
                  id: 'claimant-service-id',
                  created: new Date('2026-01-03'),
                  civilClaimantId: 'claimant-id',
                  sentToServiceDate: new Date('2026-01-03'),
                  externalPoliceDocumentId: 'police-doc-id-2',
                  serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
                },
              ],
            },
          ],
        },
      },
      'is',
    )

    expect(response.data.hasAppealSummons).toBe(false)
    expect(response.data.hasAppealSummonsBeenServed).toBe(false)
  })

  it('maps a civil-claimant mailbox read without defendant groups', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      {
        ...internalCase(null),
        civilClaimants: [
          {
            id: 'claimant-id',
            nationalId: '1111111111',
            name: 'Kröfuhafi',
            appealSpokespersonName: 'Lögmaður Nafn',
            appealSpokespersonEmail: 'lawyer@example.com',
            appealSpokespersonPhoneNumber: '5550000',
          },
        ],
        verdictAppealCase: {
          id: 'appeal-case-id',
          appealCaseNumber: '1/2026',
          appealSummonses: [
            {
              id: 'summons-id',
              created: new Date('2026-01-01'),
              services: [
                {
                  id: 'claimant-service-id',
                  created: new Date('2026-01-03'),
                  civilClaimantId: 'claimant-id',
                  sentToServiceDate: new Date('2026-01-03'),
                  externalPoliceDocumentId: 'police-doc-id-2',
                  serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
                },
              ],
            },
          ],
        },
      },
      'is',
    )

    expect(response.data.hasAppealSummons).toBe(true)
    expect(response.data.hasAppealSummonsBeenServed).toBe(true)
    expect(response.data.hasBeenServed).toBe(false)
    expect(response.data.hasRuling).toBe(false)
    expect(response.data.groups.map((group) => group.label)).toEqual([
      'Einkaréttarkröfuhafi',
      'Réttargæslumaður',
      'Málsupplýsingar',
    ])
    expect(response.data.groups[0]?.items).toContainEqual({
      label: 'Nafn',
      value: 'Kröfuhafi',
    })
    expect(response.data.groups[1]?.items).toContainEqual({
      label: 'Nafn',
      value: 'Lögmaður Nafn',
      linkType: undefined,
    })
  })

  it('does not flag defendant summons on a civil-claimant mailbox read', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      {
        ...internalCase(null),
        civilClaimants: [
          {
            id: 'claimant-id',
            nationalId: '1111111111',
            name: 'Kröfuhafi',
          },
        ],
        verdictAppealCase: {
          id: 'appeal-case-id',
          appealCaseNumber: '1/2026',
          appealSummonses: [
            {
              id: 'summons-id',
              created: new Date('2026-01-01'),
              services: [
                {
                  id: 'defendant-service-id',
                  created: new Date('2026-01-02'),
                  defendantId: 'defendant-id',
                  sentToServiceDate: new Date('2026-01-02'),
                  externalPoliceDocumentId: 'police-doc-id',
                  serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
                },
              ],
            },
          ],
        },
      },
      'is',
    )

    expect(response.data.hasAppealSummons).toBe(false)
    expect(response.data.hasAppealSummonsBeenServed).toBe(false)
  })
})
