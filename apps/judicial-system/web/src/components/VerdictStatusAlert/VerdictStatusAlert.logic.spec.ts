import type { Verdict } from '@island.is/judicial-system-web/src/graphql/schema'
import {
  ServiceRequirement,
  VerdictServiceStatus,
} from '@island.is/judicial-system-web/src/graphql/schema'

import {
  getVerdictStatusAlertKind,
  mayShowVerdictStatusAlert,
  VerdictStatusAlertKind,
} from './VerdictStatusAlert.logic'

const now = new Date().toISOString()

const verdictWith = (overrides: Partial<Verdict>): Verdict => ({
  id: 'verdict_id',
  caseId: 'case_id',
  defendantId: 'defendant_id',
  ...overrides,
})

describe('getVerdictStatusAlertKind', () => {
  it('returns SERVED_IN_LEGAL_PAPER for a verdict served in the legal paper', () => {
    expect(
      getVerdictStatusAlertKind(
        verdictWith({
          serviceStatus: VerdictServiceStatus.LEGAL_PAPER,
          serviceDate: now,
        }),
      ),
    ).toBe(VerdictStatusAlertKind.SERVED_IN_LEGAL_PAPER)
  })

  it.each([
    VerdictServiceStatus.DEFENDER,
    VerdictServiceStatus.ELECTRONICALLY,
    VerdictServiceStatus.IN_PERSON,
    VerdictServiceStatus.NOT_APPLICABLE,
  ])('returns SERVED for a verdict served with status %s', (serviceStatus) => {
    expect(
      getVerdictStatusAlertKind(
        verdictWith({ serviceStatus, serviceDate: now }),
      ),
    ).toBe(VerdictStatusAlertKind.SERVED)
  })

  it('returns IN_SERVICE for a verdict with the police and no service date', () => {
    expect(
      getVerdictStatusAlertKind(
        verdictWith({ externalPoliceDocumentId: 'police_document_id' }),
        now,
      ),
    ).toBe(VerdictStatusAlertKind.IN_SERVICE)
  })

  it('returns nothing for a verdict with the police that was never delivered to the national commissioner', () => {
    expect(
      getVerdictStatusAlertKind(
        verdictWith({ externalPoliceDocumentId: 'police_document_id' }),
      ),
    ).toBeUndefined()
  })

  it('returns nothing for a deprecated verdict, even when it is with the police', () => {
    expect(
      getVerdictStatusAlertKind(
        verdictWith({
          serviceStatus: VerdictServiceStatus.NOT_APPLICABLE,
          externalPoliceDocumentId: 'police_document_id',
        }),
        now,
      ),
    ).toBeUndefined()
  })

  it('returns nothing for a verdict that was never sent to service', () => {
    expect(
      getVerdictStatusAlertKind(
        verdictWith({ serviceRequirement: ServiceRequirement.NOT_REQUIRED }),
      ),
    ).toBeUndefined()
  })
})

describe('mayShowVerdictStatusAlert', () => {
  it('is true while the service status is fetched from the police', () => {
    expect(
      mayShowVerdictStatusAlert(
        verdictWith({ externalPoliceDocumentId: 'police_document_id' }),
      ),
    ).toBe(true)
  })

  it('is true for a served verdict', () => {
    expect(
      mayShowVerdictStatusAlert(
        verdictWith({
          serviceStatus: VerdictServiceStatus.IN_PERSON,
          serviceDate: now,
        }),
      ),
    ).toBe(true)
  })

  it('is false for a deprecated verdict', () => {
    expect(
      mayShowVerdictStatusAlert(
        verdictWith({
          serviceStatus: VerdictServiceStatus.NOT_APPLICABLE,
          externalPoliceDocumentId: 'police_document_id',
          verdictDeliveredToNationalCommissionersOffice: now,
        }),
      ),
    ).toBe(false)
  })

  it('is false for a verdict that was never sent to service', () => {
    expect(
      mayShowVerdictStatusAlert(
        verdictWith({ serviceRequirement: ServiceRequirement.NOT_REQUIRED }),
      ),
    ).toBe(false)
  })
})
