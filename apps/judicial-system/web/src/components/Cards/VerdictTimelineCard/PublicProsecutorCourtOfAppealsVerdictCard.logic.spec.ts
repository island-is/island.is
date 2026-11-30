import addDays from 'date-fns/addDays'

import { formatDate } from '@island.is/judicial-system/formatters'

import { getPublicProsecutorCourtOfAppealsVerdictItems } from './PublicProsecutorCourtOfAppealsVerdictCard.logic'

describe('getPublicProsecutorCourtOfAppealsVerdictItems', () => {
  const deadline = addDays(new Date(), 10)

  it('shows the prosecution appeal deadline', () => {
    expect(getPublicProsecutorCourtOfAppealsVerdictItems({}, deadline)).toEqual(
      [{ text: `Áfrýjunarfrestur ákæruvalds: ${formatDate(deadline)}` }],
    )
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
