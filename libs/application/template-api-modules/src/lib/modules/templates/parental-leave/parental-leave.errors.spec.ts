import { mapParentalLeaveRejection } from './parental-leave.errors'

describe('mapParentalLeaveRejection', () => {
  it.each([
    [
      'Móðir þarf að stofna umsókn fyrst',
      'PRIMARY_PARENT_APPLICATION_REQUIRED',
    ],
    ['Hlutfall (ratio) þarf að vera dagar (100)', 'INVALID_PERIOD_RATIO'],
    [
      '15 dagar komast ekki fyrir á tímabilinu 2027-06-15 - 2027-06-01',
      'PERIOD_CAPACITY_EXCEEDED',
    ],
    [
      '9,999 dagar komast ekki fyrir á tímabilinu 2027-06-01 - 2027-06-15',
      'PERIOD_CAPACITY_EXCEEDED',
    ],
    ['Óþekkt dagsetning (not-a-date)', 'INVALID_DATE'],
    ['Engar upplýsingar um fæðingardag', 'BIRTH_DATE_REQUIRED'],
    [
      'Orlof má ekki hefjast meir en mánuði fyrir fæðingardag 05/01/27 (01/01/27)',
      'PERIOD_START_TOO_EARLY',
    ],
    [
      'Orlof verður að ljúka í síðasta lagi 05/31/29 (06/15/2030)',
      'PERIOD_END_TOO_LATE',
    ],
    ['Óþekktur dagafjöldi (DINVALID)', 'INVALID_PERIOD_DAYS'],
    ['Óþekkt skattprósenta (101)', 'INVALID_TAX_PERCENTAGE'],
    ['Óþekkt skattprósenta (-1)', 'INVALID_TAX_PERCENTAGE'],
    ['Óþekkt stéttarfélag (INVALID-PROBE)', 'UNKNOWN_UNION'],
    [
      'Óþekktur dagafjöldi í days (INVALID) fyrir applicationRight M-L-GR ',
      'INVALID_RIGHTS_DAYS',
    ],
    ['Óþekkt lífeyrissjóður (INVALID-PROBE)', 'UNKNOWN_PENSION_FUND'],
    [
      'Prósenta (101%) fyrir séreignasjóð þarf að vera núll ef ekki er greitt í séreignarsjóð',
      'PRIVATE_PENSION_RATIO_WITHOUT_FUND',
    ],
  ])('maps "%s" to a stable code and localized descriptor', (text, code) => {
    const mapped = mapParentalLeaveRejection(text)

    expect(mapped?.code).toBe(code)
    expect(mapped?.message.id).toMatch(/^pl\.application:submit\./)
    expect(mapped?.message.defaultMessage).toBeTruthy()
    expect(JSON.stringify(mapped?.message)).not.toContain('INVALID-PROBE')
  })

  it.each([
    '',
    'An error occured while processing your request.',
    'The Certificate already exists.',
    'Current Applicant Process does not allow rights changes - Afgreidd',
    'prefix Móðir þarf að stofna umsókn fyrst',
    'Móðir þarf að stofna umsókn fyrst extra information',
  ])('does not infer a known rule from an unverified message: %p', (text) => {
    expect(mapParentalLeaveRejection(text)).toBeUndefined()
  })
})
