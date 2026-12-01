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

  describe('appeal verdict', () => {
    const caseWithAppealVerdict = (
      appealVerdict?: NonNullable<
        InternalCaseResponse['defendants']
      >[number]['appealVerdict'],
    ): InternalCaseResponse => ({
      ...internalCase(null),
      defendants: [{ id: 'defendant-id', appealVerdict }],
    })

    it('is available once the police hold the document', () => {
      const response = CaseResponse.fromInternalCaseResponse(
        caseWithAppealVerdict({
          id: 'appeal-verdict-id',
          created: new Date(),
          externalPoliceDocumentId: 'police-doc-id',
          serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
        }),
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
        'is',
      )

      expect(response.data.hasAppealVerdict).toBe(true)
      expect(response.data.hasAppealVerdictBeenServed).toBe(false)
    })

    it('is not available when the defendant has none', () => {
      const response = CaseResponse.fromInternalCaseResponse(
        caseWithAppealVerdict(),
        'is',
      )

      expect(response.data.hasAppealVerdict).toBe(false)
    })
  })
})
