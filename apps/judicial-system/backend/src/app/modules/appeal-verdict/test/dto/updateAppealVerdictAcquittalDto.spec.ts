import { plainToInstance } from 'class-transformer'
import { validateSync } from 'class-validator'

import { UpdateAppealVerdictAcquittalDto } from '../../dto/updateAppealVerdictAcquittal.dto'

const errorsOf = (plain: Record<string, unknown>) =>
  validateSync(plainToInstance(UpdateAppealVerdictAcquittalDto, plain))

describe('UpdateAppealVerdictAcquittalDto', () => {
  it.each([true, false])('should accept %s', (value) => {
    expect(errorsOf({ isAcquittedByPublicProsecutionOffice: value })).toEqual(
      [],
    )
  })

  it.each([
    ['no value', {}],
    ['null', { isAcquittedByPublicProsecutionOffice: null }],
    ['a string', { isAcquittedByPublicProsecutionOffice: 'true' }],
    ['a number', { isAcquittedByPublicProsecutionOffice: 1 }],
  ])('should refuse %s', (_, plain) => {
    const errors = errorsOf(plain)

    expect(errors).toHaveLength(1)
    expect(errors[0].property).toBe('isAcquittedByPublicProsecutionOffice')
  })
})
