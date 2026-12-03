import {
  Institution,
  User,
  UserRole,
  VerdictServiceStatus,
} from '@island.is/judicial-system/types'

import { InternalCaseResponse } from './internal/internalCase.response'
import { AppealSummonsRecipientRole } from './appealSummons.response'
import { CaseResponse } from './case.response'

const court = { name: 'Héraðsdómur Reykjavíkur' } as Institution
const prosecutorsOffice = {
  name: 'Lögreglustjórinn á Suðurnesjum',
} as Institution
const prosecutor = { name: 'Sigríður Saksóknari' } as User

const DEFENDANT_NATIONAL_ID = '0000000000'
const CLAIMANT_NATIONAL_ID = '1111111111'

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
      DEFENDANT_NATIONAL_ID,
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
      DEFENDANT_NATIONAL_ID,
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
      DEFENDANT_NATIONAL_ID,
      'is',
    )

    expect(informationItems(response)).toContainEqual({
      label: 'Dómari',
      value: 'Ekki skráð',
    })
  })

  describe('appeal verdict', () => {
    const caseWithAppealVerdict = (
      appealVerdict?: NonNullable<
        InternalCaseResponse['defendants']
      >[number]['appealVerdict'],
    ): InternalCaseResponse => ({
      ...internalCase(null),
      defendants: [
        {
          id: 'defendant-id',
          nationalId: DEFENDANT_NATIONAL_ID,
          appealVerdict,
        },
      ],
    })

    it('is available once the police hold the document', () => {
      const response = CaseResponse.fromInternalCaseResponse(
        caseWithAppealVerdict({
          id: 'appeal-verdict-id',
          created: new Date(),
          externalPoliceDocumentId: 'police-doc-id',
          serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
        }),
        DEFENDANT_NATIONAL_ID,
        'is',
      )

      expect(response.data.hasAppealVerdict).toBe(true)
      expect(response.data.hasAppealVerdictBeenServed).toBe(true)
    })

    it('is not available before the police hold the document', () => {
      const response = CaseResponse.fromInternalCaseResponse(
        caseWithAppealVerdict({
          id: 'appeal-verdict-id',
          created: new Date(),
          serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
        }),
        DEFENDANT_NATIONAL_ID,
        'is',
      )

      expect(response.data.hasAppealVerdict).toBe(false)
      expect(response.data.hasAppealVerdictBeenServed).toBe(false)
    })

    it('has not been served until the service status is successful', () => {
      const response = CaseResponse.fromInternalCaseResponse(
        caseWithAppealVerdict({
          id: 'appeal-verdict-id',
          created: new Date(),
          externalPoliceDocumentId: 'police-doc-id',
        }),
        DEFENDANT_NATIONAL_ID,
        'is',
      )

      expect(response.data.hasAppealVerdict).toBe(true)
      expect(response.data.hasAppealVerdictBeenServed).toBe(false)
    })

    it('is not available when the defendant has none', () => {
      const response = CaseResponse.fromInternalCaseResponse(
        caseWithAppealVerdict(),
        DEFENDANT_NATIONAL_ID,
        'is',
      )

      expect(response.data.hasAppealVerdict).toBe(false)
      expect(response.data.hasAppealVerdictBeenServed).toBe(false)
    })
  })

  it('flags a served appeal summons for a defendant mailbox read', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      {
        ...internalCase(null),
        defendants: [
          {
            id: 'defendant-id',
            nationalId: DEFENDANT_NATIONAL_ID,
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
      DEFENDANT_NATIONAL_ID,
      'is',
    )

    expect(response.data.hasAppealSummons).toBe(true)
    expect(response.data.hasAppealSummonsBeenServed).toBe(true)
    expect(response.data.recipientRole).toBe(
      AppealSummonsRecipientRole.DEFENDANT,
    )
    expect(response.data.groups[0]?.label).toBe('Varnaraðili')
  })

  it('does not flag civil-claimant summons on a defendant mailbox read', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      {
        ...internalCase(null),
        defendants: [
          {
            id: 'defendant-id',
            nationalId: DEFENDANT_NATIONAL_ID,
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
      DEFENDANT_NATIONAL_ID,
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
            nationalId: CLAIMANT_NATIONAL_ID,
            name: 'Kröfuhafi',
            hasSpokesperson: true,
            spokespersonIsLawyer: true,
            isSpokespersonConfirmed: true,
            spokespersonName: 'Lögmaður Nafn',
            spokespersonEmail: 'lawyer@example.com',
            spokespersonPhoneNumber: '5550000',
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
      CLAIMANT_NATIONAL_ID,
      'is',
    )

    expect(response.data.hasAppealSummons).toBe(true)
    expect(response.data.hasAppealSummonsBeenServed).toBe(true)
    expect(response.data.recipientRole).toBe(
      AppealSummonsRecipientRole.CIVIL_CLAIMANT,
    )
    expect(response.data.hasBeenServed).toBe(false)
    expect(response.data.hasRuling).toBe(false)
    expect(response.data.groups.map((group) => group.label)).toEqual([
      'Einkaréttarkröfuhafi',
      'Lögmaður',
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
            nationalId: CLAIMANT_NATIONAL_ID,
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
      CLAIMANT_NATIONAL_ID,
      'is',
    )

    expect(response.data.hasAppealSummons).toBe(false)
    expect(response.data.hasAppealSummonsBeenServed).toBe(false)
  })

  it('does not flag another civil claimant summons on a civil-claimant mailbox read', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      {
        ...internalCase(null),
        civilClaimants: [
          {
            id: 'claimant-id',
            nationalId: CLAIMANT_NATIONAL_ID,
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
                  id: 'other-claimant-service-id',
                  created: new Date('2026-01-02'),
                  civilClaimantId: 'other-claimant-id',
                  sentToServiceDate: new Date('2026-01-02'),
                  externalPoliceDocumentId: 'police-doc-id',
                  serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
                },
              ],
            },
          ],
        },
      },
      CLAIMANT_NATIONAL_ID,
      'is',
    )

    expect(response.data.hasAppealSummons).toBe(false)
    expect(response.data.hasAppealSummonsBeenServed).toBe(false)
  })

  it('selects the civil claimant by national id when both parties are present', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      {
        ...internalCase(null),
        defendants: [
          {
            id: 'defendant-id',
            nationalId: DEFENDANT_NATIONAL_ID,
            name: 'Gervimaður',
          },
        ],
        civilClaimants: [
          {
            id: 'claimant-id',
            nationalId: CLAIMANT_NATIONAL_ID,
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
                  externalPoliceDocumentId: 'police-doc-defendant',
                  serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
                },
                {
                  id: 'claimant-service-id',
                  created: new Date('2026-01-03'),
                  civilClaimantId: 'claimant-id',
                  sentToServiceDate: new Date('2026-01-03'),
                  externalPoliceDocumentId: 'police-doc-claimant',
                  serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
                },
              ],
            },
          ],
        },
      },
      CLAIMANT_NATIONAL_ID,
      'is',
    )

    expect(response.data.groups[0]?.label).toBe('Einkaréttarkröfuhafi')
    expect(response.data.groups[0]?.items).toContainEqual({
      label: 'Nafn',
      value: 'Kröfuhafi',
    })
    expect(response.data.hasAppealSummons).toBe(true)
    expect(response.data.hasAppealSummonsBeenServed).toBe(true)
  })

  it('prefers the defendant when the national id matches a defendant', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      {
        ...internalCase(null),
        defendants: [
          {
            id: 'defendant-id',
            nationalId: DEFENDANT_NATIONAL_ID,
            name: 'Gervimaður',
          },
        ],
        civilClaimants: [
          {
            id: 'claimant-id',
            nationalId: CLAIMANT_NATIONAL_ID,
            name: 'Kröfuhafi',
          },
        ],
      },
      DEFENDANT_NATIONAL_ID,
      'is',
    )

    expect(response.data.groups[0]?.label).toBe('Varnaraðili')
    expect(response.data.groups[0]?.items).toContainEqual({
      label: 'Nafn',
      value: 'Gervimaður',
    })
  })

  it('selects defendant by national id when the matching defendant is not first', () => {
    const response = CaseResponse.fromInternalCaseResponse(
      {
        ...internalCase(null),
        defendants: [
          {
            id: 'non-matching-defendant-id',
            nationalId: '9999999999',
            name: 'Óviðkomandi',
          },
          {
            id: 'defendant-id',
            nationalId: DEFENDANT_NATIONAL_ID,
            name: 'Gervimaður',
          },
        ],
      },
      DEFENDANT_NATIONAL_ID,
      'is',
    )

    expect(response.data.groups[0]?.label).toBe('Varnaraðili')
    expect(response.data.groups[0]?.items).toContainEqual({
      label: 'Nafn',
      value: 'Gervimaður',
    })
  })
})
