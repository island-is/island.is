import { createIntl } from 'react-intl'
import {
  errorMessages,
  vmstFieldLabels,
} from '@island.is/application/templates/parental-leave'
import {
  formatParentalLeaveFieldErrors,
  mapParentalLeaveFieldErrors,
  mapParentalLeaveRejection,
} from './parental-leave.errors'

describe('mapParentalLeaveFieldErrors', () => {
  const intl = createIntl({
    locale: 'is',
    defaultLocale: 'is',
    messages: {},
    onError: (error) => {
      throw error
    },
  })
  const formatGuidance = (
    fields: ReturnType<typeof mapParentalLeaveFieldErrors>,
    formatter = intl,
  ) =>
    formatParentalLeaveFieldErrors(fields, (descriptor, values) =>
      formatter.formatMessage(descriptor, values),
    )

  it.each([
    ['Email', 'EMAIL', 'Netfang umsækjanda.'],
    ['PhoneNumber', 'PHONE_NUMBER', 'Símanúmer umsækjanda.'],
    ['OtherParentId', 'OTHER_PARENT', 'Upplýsingar um hitt foreldrið.'],
    [
      'ExpectedDateOfBirth',
      'EXPECTED_BIRTH_DATE',
      'Áætlaðan fæðingardag barns.',
    ],
    ['DateOfBirth', 'BIRTH_DATE', 'Fæðingardag barns.'],
    ['AdoptionDate', 'ADOPTION_DATE', 'Ættleiðingardag barns.'],
    ['PaymentInfo', 'PAYMENT_INFO', 'Greiðsluupplýsingar.'],
    ['PaymentInfo.BankAccount', 'BANK_ACCOUNT', 'Bankareikning.'],
    [
      'PaymentInfo.PersonalAllowance',
      'PERSONAL_ALLOWANCE',
      'Hlutfall persónuafsláttar.',
    ],
    [
      'PaymentInfo.PersonalAllowanceFromSpouse',
      'SPOUSE_ALLOWANCE',
      'Hlutfall persónuafsláttar frá maka.',
    ],
    ['PaymentInfo.Union', 'UNION', 'Stéttarfélag.'],
    ['PaymentInfo.Union.Id', 'UNION', 'Stéttarfélag.'],
    ['PaymentInfo.PensionFund', 'PENSION_FUND', 'Lífeyrissjóð.'],
    ['PaymentInfo.PensionFund.Id', 'PENSION_FUND', 'Lífeyrissjóð.'],
    [
      'PaymentInfo.PrivatePensionFund',
      'PRIVATE_PENSION_FUND',
      'Séreignarsjóð.',
    ],
    [
      'PaymentInfo.PrivatePensionFund.Id',
      'PRIVATE_PENSION_FUND',
      'Séreignarsjóð.',
    ],
    [
      'PaymentInfo.PrivatePensionFundRatio',
      'PRIVATE_PENSION_RATIO',
      'Hlutfall í séreignarsjóð.',
    ],
    ['Periods', 'PERIODS', 'Orlofstímabil.'],
    ['Periods[0]', 'PERIODS', 'Orlofstímabil.'],
    ['Periods[0].From', 'PERIOD_START', 'Upphafsdagsetningar orlofstímabila.'],
    ['Periods[1].To', 'PERIOD_END', 'Lokadagsetningar orlofstímabila.'],
    ['Periods[2].Ratio', 'PERIOD_DAYS', 'Dagafjölda orlofstímabila.'],
    ['Employers', 'EMPLOYERS', 'Upplýsingar um vinnuveitendur.'],
    ['Employers[0]', 'EMPLOYERS', 'Upplýsingar um vinnuveitendur.'],
    ['Employers[0].Email', 'EMPLOYER_EMAIL', 'Netföng vinnuveitenda.'],
    [
      'Employers[0].NationalRegistryId',
      'EMPLOYER_ID',
      'Kennitölur vinnuveitenda.',
    ],
    [
      'Employers[1].ApproverNationalRegistryId',
      'EMPLOYER_APPROVER_ID',
      'Kennitölur samþykkjenda hjá vinnuveitendum.',
    ],
  ])('maps %s to a localized label and safe code', (path, code, label) => {
    const mapped = mapParentalLeaveFieldErrors({
      [path]: ['Rejected sensitive-value'],
    })
    const message = formatGuidance(mapped)

    expect(mapped.codes).toEqual([code])
    expect(mapped.hasUnknownFields).toBe(false)
    expect(message).toContain(label)
    expect(message).not.toContain('Einnig þarf')
    expect(JSON.stringify(mapped)).not.toContain('sensitive-value')
  })

  it('deduplicates labels and formats multiple fields in a stable order', () => {
    const mapped = mapParentalLeaveFieldErrors({
      'Employers[2].Email': ['invalid'],
      'PaymentInfo.Union.Id': ['invalid'],
      'Employers[0].Email': ['invalid'],
      'PaymentInfo.Union': ['required'],
    })

    expect(mapped.codes).toEqual(['UNION', 'EMPLOYER_EMAIL'])
    expect(formatGuidance(mapped)).toBe(
      'Vinsamlegast yfirfarðu eftirfarandi upplýsingar: Stéttarfélag. Netföng vinnuveitenda.',
    )
  })

  it('adds general guidance when any field is unknown', () => {
    const mapped = mapParentalLeaveFieldErrors({
      'PaymentInfo.Union': ['sensitive-value'],
      'Unknown.sensitive-path': ['sensitive-value'],
    })

    expect(mapped.codes).toEqual(['UNION'])
    expect(mapped.hasUnknownFields).toBe(true)
    expect(formatGuidance(mapped)).toBe(
      'Vinsamlegast yfirfarðu eftirfarandi upplýsingar: Stéttarfélag. Einnig þarf að yfirfara aðrar upplýsingar í umsókninni. Ef ekki er ljóst hvað þarf að leiðrétta skaltu hafa samband við Vinnumálastofnun.',
    )
    expect(JSON.stringify(mapped)).not.toContain('sensitive')
  })

  it.each([
    'Unknown.sensitive-path',
    'PaymentInfo.Union.sensitive-path',
    'Periods[sensitive-path].From',
    'Periods[-1].From',
    'Employers[0].Email.sensitive-path',
    'ApplicationRights[0].Days',
    'RightsCode',
  ])('uses the general fallback for unrecognized field %s', (path) => {
    expect(
      mapParentalLeaveFieldErrors({ [path]: ['sensitive-value'] }),
    ).toEqual({
      codes: [],
      hasUnknownFields: true,
      labels: [],
    })
  })

  it('translates the summary and each field label in the selected language', () => {
    const mapped = mapParentalLeaveFieldErrors({
      'PaymentInfo.Union': ['sensitive-value'],
      'Employers[0].Email': ['sensitive-value'],
    })
    const english = createIntl({
      locale: 'en',
      messages: {
        [errorMessages.vmstFieldValidation.id]: 'Review: {fields}',
        [vmstFieldLabels.UNION.id]: 'Union.',
        [vmstFieldLabels.EMPLOYER_EMAIL.id]: 'Employer email.',
      },
    })

    expect(formatGuidance(mapped, english)).toBe(
      'Review: Union. Employer email.',
    )
    expect(mapped.labels).toEqual([
      vmstFieldLabels.UNION,
      vmstFieldLabels.EMPLOYER_EMAIL,
    ])
  })
})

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
