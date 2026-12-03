import {
  InformationForDefendant,
  Institution,
  ServiceRequirement,
  User,
  VerdictAppealDecision,
  VerdictServiceStatus,
} from '@island.is/judicial-system/types'

import { InternalCaseResponse } from './internal/internalCase.response'
import { AppealVerdictResponse } from './appealVerdict.response'

const nationalId = '0000000000'

const baseCase = (
  appealVerdict: Partial<
    NonNullable<
      NonNullable<InternalCaseResponse['defendants']>[number]['appealVerdict']
    >
  > = {},
  appealRulingDate: Date | undefined = new Date(),
): InternalCaseResponse => ({
  id: 'case-id',
  courtCaseNumber: 'S-1234/2026',
  defendants: [
    {
      id: 'defendant-id',
      nationalId,
      name: 'Gervimaður',
      appealVerdict: {
        id: 'appeal-verdict-id',
        created: new Date('2026-01-01'),
        externalPoliceDocumentId: 'police-doc-id',
        serviceRequirement: ServiceRequirement.REQUIRED,
        serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
        serviceDate: new Date(),
        serviceInformationForDefendant: [
          InformationForDefendant.INFORMATION_ON_APPEAL_TO_SUPREME_COURT,
        ],
        ...appealVerdict,
      },
    },
  ],
  court: { name: 'Héraðsdómur Reykjavíkur' } as Institution,
  prosecutorsOffice: { name: 'Ríkissaksóknari' } as Institution,
  prosecutor: { name: 'Sigríður Saksóknari' } as User,
  verdictAppealCase: {
    id: 'appeal-case-id',
    appealCaseNumber: '12/2026',
    appealRulingDate,
    appealConclusion: 'Dómur Landsréttar er staðfestur.',
  },
})

const group = (response: AppealVerdictResponse, label: string) =>
  response.groups?.find((candidate) => candidate.label === label)

describe('AppealVerdictResponse.fromInternalCaseResponse', () => {
  it('shows the Court of Appeals as the court with its case number', () => {
    const response = AppealVerdictResponse.fromInternalCaseResponse(
      baseCase(),
      nationalId,
      'is',
    )

    const items = group(response, 'Niðurstaða dóms')?.items

    expect(items).toContainEqual({ label: 'Dómstóll', value: 'Landsréttur' })
    expect(items).toContainEqual({ label: 'Málsnúmer', value: '12/2026' })
  })

  it('uses the appeal conclusion as the ruling text', () => {
    const response = AppealVerdictResponse.fromInternalCaseResponse(
      baseCase(),
      nationalId,
      'is',
    )

    expect(group(response, 'Dómsorð')?.items).toEqual([
      { value: 'Dómur Landsréttar er staðfestur.', type: 'text' },
    ])
  })

  it('offers the appeal decision radios while the deadline is open', () => {
    const response = AppealVerdictResponse.fromInternalCaseResponse(
      baseCase(),
      nationalId,
      'is',
    )

    const radios = group(response, 'Afstaða til dóms')?.items.filter(
      (item) => item.type === 'radioButton',
    )

    expect(radios?.map((item) => item.value)).toEqual([
      VerdictAppealDecision.POSTPONE,
      VerdictAppealDecision.ACCEPT,
    ])
    expect(
      group(response, 'Niðurstaða dóms')?.items.some(
        (item) => item.label === 'Áfrýjunarfrestur til og með',
      ),
    ).toBe(true)
  })

  it('shows the decision instead of the radios once the deadline has passed', () => {
    const served = new Date('2025-01-01')

    const response = AppealVerdictResponse.fromInternalCaseResponse(
      baseCase(
        {
          serviceDate: served,
          appealDecision: VerdictAppealDecision.ACCEPT,
        },
        served,
      ),
      nationalId,
      'is',
    )

    expect(response.appealDecision).toBe(VerdictAppealDecision.ACCEPT)
    expect(group(response, 'Afstaða til dóms')).toBeUndefined()
    expect(group(response, 'Niðurstaða dóms')?.items).toContainEqual({
      label: 'Afstaða til dóms',
      value: 'Unir dómi',
    })
  })

  it('counts the deadline from the appeal ruling date when no service is required', () => {
    const response = AppealVerdictResponse.fromInternalCaseResponse(
      baseCase(
        {
          serviceRequirement: ServiceRequirement.NOT_REQUIRED,
          serviceDate: undefined,
        },
        new Date('2025-01-01'),
      ),
      nationalId,
      'is',
    )

    expect(group(response, 'Afstaða til dóms')).toBeUndefined()
  })

  it('does not offer radios when service is required but no service date exists yet', () => {
    const response = AppealVerdictResponse.fromInternalCaseResponse(
      baseCase(
        {
          serviceRequirement: ServiceRequirement.REQUIRED,
          serviceDate: undefined,
        },
        new Date(),
      ),
      nationalId,
      'is',
    )

    expect(group(response, 'Afstaða til dóms')).toBeUndefined()
    expect(group(response, 'Niðurstaða dóms')?.items).toContainEqual({
      label: 'Áfrýjunarfrestur til og með',
      value: 'Ekki skráð',
    })
  })

  it('drops district-court instructions saved on a Court of Appeals verdict', () => {
    const response = AppealVerdictResponse.fromInternalCaseResponse(
      baseCase({
        serviceInformationForDefendant: [
          InformationForDefendant.INFORMATION_ON_APPEAL_TO_COURT_OF_APPEALS,
          InformationForDefendant.INSTRUCTIONS_ON_REOPENING_OUT_OF_COURT_CASES,
          InformationForDefendant.INFORMATION_ON_APPEAL_TO_SUPREME_COURT,
        ],
      }),
      nationalId,
      'is',
    )

    const instructions = group(
      response,
      'Upplýsingar og leiðbeiningar tengdar þessum dómi',
    )?.items

    expect(instructions).toHaveLength(1)
    expect(instructions?.[0].label).toBe(
      'Upplýsingar um áfrýjun til Hæstaréttar og áfrýjunarfresti',
    )
  })

  it('renders the Supreme Court instructions in the requested language', () => {
    const response = AppealVerdictResponse.fromInternalCaseResponse(
      baseCase(),
      nationalId,
      'en',
    )

    const instructions = group(
      response,
      'Information and instructions related to this judgement',
    )?.items

    expect(instructions).toHaveLength(1)
    expect(instructions?.[0].label).toBe(
      'Information about appeals to the Supreme Court of Iceland and appeal deadlines',
    )
    expect(instructions?.[0].value).toContain(
      'https://island.is/en/process-of-criminal-cases-in-the-icelandic-justice-system',
    )
  })
})
