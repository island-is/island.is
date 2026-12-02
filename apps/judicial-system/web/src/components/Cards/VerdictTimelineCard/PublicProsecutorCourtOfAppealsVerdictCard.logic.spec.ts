import addDays from 'date-fns/addDays'

import { formatDate } from '@island.is/judicial-system/formatters'
import {
  ServiceRequirement,
  VerdictAppealDecision,
  VerdictServiceStatus,
} from '@island.is/judicial-system-web/src/graphql/schema'

import {
  getPublicProsecutorCourtOfAppealsVerdictItems,
  isCourtOfAppealsVerdictReadyForEnforcement,
  isCourtOfAppealsVerdictServed,
} from './PublicProsecutorCourtOfAppealsVerdictCard.logic'

const withAppealVerdict = (
  appealVerdict: Partial<{
    serviceRequirement: ServiceRequirement
    serviceStatus: VerdictServiceStatus
    serviceDate: string
    appealDecision: VerdictAppealDecision
    serviceDecisionConfirmedDate: string
  }>,
) => ({ appealVerdicts: [{ id: 'appeal_verdict_id', ...appealVerdict }] })

describe('isCourtOfAppealsVerdictServed', () => {
  it('is true for a required service the police completed', () => {
    expect(
      isCourtOfAppealsVerdictServed(
        withAppealVerdict({
          serviceRequirement: ServiceRequirement.REQUIRED,
          serviceStatus: VerdictServiceStatus.IN_PERSON,
          serviceDate: new Date().toISOString(),
        }),
      ),
    ).toBe(true)
  })

  it.each([
    ['no verdict row', {}],
    [
      'a decision not sent yet',
      withAppealVerdict({ serviceRequirement: ServiceRequirement.REQUIRED }),
    ],
    [
      'a failed service',
      withAppealVerdict({
        serviceRequirement: ServiceRequirement.REQUIRED,
        serviceStatus: VerdictServiceStatus.FAILED,
        serviceDate: new Date().toISOString(),
      }),
    ],
    [
      'a verdict that needs no service',
      withAppealVerdict({
        serviceRequirement: ServiceRequirement.NOT_REQUIRED,
      }),
    ],
  ])('is false for %s', (_, defendant) => {
    expect(isCourtOfAppealsVerdictServed(defendant)).toBe(false)
  })
})

describe('isCourtOfAppealsVerdictReadyForEnforcement', () => {
  const serviceDecisionConfirmedDate = new Date().toISOString()
  const noServiceNeeded = {
    serviceRequirement: ServiceRequirement.NOT_REQUIRED,
  }
  const presentWithStance = {
    serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
    appealDecision: VerdictAppealDecision.POSTPONE,
  }

  it.each([
    ['a verdict that needs no service', noServiceNeeded],
    [
      'a defendant present at the ruling who has taken a stance',
      presentWithStance,
    ],
  ])('is true for %s once the decision is confirmed', (_, appealVerdict) => {
    expect(
      isCourtOfAppealsVerdictReadyForEnforcement(
        withAppealVerdict({ ...appealVerdict, serviceDecisionConfirmedDate }),
      ),
    ).toBe(true)
  })

  it.each([
    ['a verdict that needs no service', noServiceNeeded],
    [
      'a defendant present at the ruling who has taken a stance',
      presentWithStance,
    ],
  ])(
    'is false for %s while the decision is only picked',
    (_, appealVerdict) => {
      expect(
        isCourtOfAppealsVerdictReadyForEnforcement(
          withAppealVerdict(appealVerdict),
        ),
      ).toBe(false)
    },
  )

  it('is true for a served verdict', () => {
    expect(
      isCourtOfAppealsVerdictReadyForEnforcement(
        withAppealVerdict({
          serviceRequirement: ServiceRequirement.REQUIRED,
          serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
          serviceDate: new Date().toISOString(),
        }),
      ),
    ).toBe(true)
  })

  it.each([
    ['no service decision', {}],
    [
      'a defendant present at the ruling without a stance',
      withAppealVerdict({
        serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
        serviceDecisionConfirmedDate,
      }),
    ],
    [
      'a verdict still being served',
      withAppealVerdict({
        serviceRequirement: ServiceRequirement.REQUIRED,
        serviceDecisionConfirmedDate,
      }),
    ],
  ])('is false for %s even when confirmed', (_, defendant) => {
    expect(isCourtOfAppealsVerdictReadyForEnforcement(defendant)).toBe(false)
  })
})

describe('getPublicProsecutorCourtOfAppealsVerdictItems', () => {
  const deadline = addDays(new Date(), 10)

  it('shows the prosecution appeal deadline', () => {
    expect(getPublicProsecutorCourtOfAppealsVerdictItems({}, deadline)).toEqual(
      [{ text: `Áfrýjunarfrestur ákæruvalds: ${formatDate(deadline)}` }],
    )
  })

  it('shows the service decision once the office has made it', () => {
    expect(
      getPublicProsecutorCourtOfAppealsVerdictItems(
        withAppealVerdict({ serviceRequirement: ServiceRequirement.REQUIRED }),
        deadline,
      ),
    ).toEqual([
      { text: `Áfrýjunarfrestur ákæruvalds: ${formatDate(deadline)}` },
      { text: 'Birta skal dómfellda dóminn' },
    ])
  })

  it('shows when the verdict was served', () => {
    const serviceDate = new Date().toISOString()

    expect(
      getPublicProsecutorCourtOfAppealsVerdictItems(
        withAppealVerdict({
          serviceRequirement: ServiceRequirement.REQUIRED,
          serviceStatus: VerdictServiceStatus.IN_PERSON,
          serviceDate,
        }),
        undefined,
      ),
    ).toEqual([
      { text: 'Birta skal dómfellda dóminn' },
      { text: `Dómur birtur ${formatDate(serviceDate)}` },
    ])
  })

  it('does not show a failed service as served', () => {
    expect(
      getPublicProsecutorCourtOfAppealsVerdictItems(
        withAppealVerdict({
          serviceRequirement: ServiceRequirement.REQUIRED,
          serviceStatus: VerdictServiceStatus.FAILED,
          serviceDate: new Date().toISOString(),
        }),
        undefined,
      ),
    ).toEqual([{ text: 'Birta skal dómfellda dóminn' }])
  })

  it('shows the stance of a defendant present at the ruling', () => {
    expect(
      getPublicProsecutorCourtOfAppealsVerdictItems(
        withAppealVerdict({
          serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
          appealDecision: VerdictAppealDecision.ACCEPT,
        }),
        undefined,
      ),
    ).toEqual([
      { text: 'Dómfelldi var viðstaddur dómsuppkvaðningu' },
      { text: 'Afstaða dómfellda: Unir dómi' },
    ])
  })

  it('shows nothing without a deadline or enforcement', () => {
    expect(
      getPublicProsecutorCourtOfAppealsVerdictItems({}, undefined),
    ).toEqual([])
  })

  it('shows when the verdict was sent for enforcement', () => {
    const sentToPrisonAdminDate = new Date().toISOString()

    expect(
      getPublicProsecutorCourtOfAppealsVerdictItems(
        { isSentToPrisonAdmin: true, sentToPrisonAdminDate },
        deadline,
      ),
    ).toContainEqual({
      text: `Sent til fullnustu ${formatDate(sentToPrisonAdminDate)}`,
    })
  })

  it('shows when the case was closed without enforcement', () => {
    const closedWithoutEnforcementDate = new Date().toISOString()

    expect(
      getPublicProsecutorCourtOfAppealsVerdictItems(
        { isClosedWithoutEnforcement: true, closedWithoutEnforcementDate },
        deadline,
      ),
    ).toContainEqual({
      text: `Máli lokið án fullnustu ${formatDate(
        closedWithoutEnforcementDate,
      )}`,
    })
  })

  it('leaves out a sent date the defendant was revoked from', () => {
    expect(
      getPublicProsecutorCourtOfAppealsVerdictItems(
        {
          isSentToPrisonAdmin: false,
          sentToPrisonAdminDate: new Date().toISOString(),
        },
        undefined,
      ),
    ).toEqual([])
  })
})
