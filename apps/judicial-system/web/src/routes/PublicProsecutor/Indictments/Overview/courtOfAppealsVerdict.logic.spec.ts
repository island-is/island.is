import addDays from 'date-fns/addDays'

import { formatDate } from '@island.is/judicial-system/formatters'

import { getProsecutionSupremeCourtAppealDeadline } from './courtOfAppealsVerdict.logic'

describe('getProsecutionSupremeCourtAppealDeadline', () => {
  it('runs 28 days from the ruling date, to the end of the day', () => {
    const deadline = getProsecutionSupremeCourtAppealDeadline(
      new Date(2026, 4, 16, 14, 0).toISOString(),
    )

    expect(formatDate(deadline)).toBe('13.06.2026')
    expect(deadline?.getHours()).toBe(23)
    expect(deadline?.getMinutes()).toBe(59)
  })

  it('follows the ruling date', () => {
    const rulingDate = new Date()

    expect(
      formatDate(
        getProsecutionSupremeCourtAppealDeadline(rulingDate.toISOString()),
      ),
    ).toBe(formatDate(addDays(rulingDate, 28)))
  })

  it.each([undefined, null, ''])(
    'is undefined without a ruling date (%p)',
    (appealRulingDate) => {
      expect(
        getProsecutionSupremeCourtAppealDeadline(appealRulingDate),
      ).toBeUndefined()
    },
  )
})
