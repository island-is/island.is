import { InternalCaseResponse } from './internal/internalCase.response'
import { getAppealVerdictAvailabilityError } from './appealVerdict.availability'

const nationalId = '0000000000'

const caseData = (
  overrides: Partial<InternalCaseResponse> & {
    appealVerdict?: NonNullable<
      NonNullable<InternalCaseResponse['defendants']>[number]['appealVerdict']
    >
  } = {},
): InternalCaseResponse => {
  const { appealVerdict, ...rest } = overrides

  return {
    id: 'case-id',
    courtCaseNumber: 'S-1/2026',
    defendants: [
      {
        id: 'defendant-id',
        nationalId,
        ...(appealVerdict ? { appealVerdict } : {}),
      },
    ],
    court: { name: 'Héraðsdómur' } as InternalCaseResponse['court'],
    prosecutorsOffice: {
      name: 'Ríkissaksóknari',
    } as InternalCaseResponse['prosecutorsOffice'],
    prosecutor: {
      name: 'Prosecutor Name',
    } as InternalCaseResponse['prosecutor'],
    verdictAppealCase: {
      id: 'appeal-case-id',
      appealCaseNumber: '1/2026',
      appealRulingDate: new Date('2026-01-15'),
    },
    ...rest,
  }
}

describe('getAppealVerdictAvailabilityError', () => {
  it('returns nothing when the police hold the document and the CoA has ruled', () => {
    expect(
      getAppealVerdictAvailabilityError(
        caseData({
          appealVerdict: {
            id: 'appeal-verdict-id',
            created: new Date(),
            externalPoliceDocumentId: 'police-doc-id',
          },
        }),
        nationalId,
      ),
    ).toBeUndefined()
  })

  it('requires the police document id', () => {
    expect(
      getAppealVerdictAvailabilityError(
        caseData({
          appealVerdict: {
            id: 'appeal-verdict-id',
            created: new Date(),
          },
        }),
        nationalId,
      ),
    ).toBe('Appeal verdict is not available for case case-id')
  })

  it('requires the Court of Appeals ruling date', () => {
    expect(
      getAppealVerdictAvailabilityError(
        caseData({
          appealVerdict: {
            id: 'appeal-verdict-id',
            created: new Date(),
            externalPoliceDocumentId: 'police-doc-id',
          },
          verdictAppealCase: {
            id: 'appeal-case-id',
            appealCaseNumber: '1/2026',
          },
        }),
        nationalId,
      ),
    ).toBe('Appeal verdict has not been issued for case case-id')
  })
})
