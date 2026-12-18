import {
  errorMessages,
  vmstFieldLabels,
} from '@island.is/application/templates/parental-leave'
import type { StaticTextObject } from '@island.is/application/types'

const fieldMappings = [
  ['EMAIL', /^Email$/],
  ['PHONE_NUMBER', /^PhoneNumber$/],
  ['OTHER_PARENT', /^OtherParentId$/],
  ['EXPECTED_BIRTH_DATE', /^ExpectedDateOfBirth$/],
  ['BIRTH_DATE', /^DateOfBirth$/],
  ['ADOPTION_DATE', /^AdoptionDate$/],
  ['PAYMENT_INFO', /^PaymentInfo$/],
  ['BANK_ACCOUNT', /^PaymentInfo\.BankAccount$/],
  ['PERSONAL_ALLOWANCE', /^PaymentInfo\.PersonalAllowance$/],
  ['SPOUSE_ALLOWANCE', /^PaymentInfo\.PersonalAllowanceFromSpouse$/],
  ['UNION', /^PaymentInfo\.Union(?:\.Id)?$/],
  ['PENSION_FUND', /^PaymentInfo\.PensionFund(?:\.Id)?$/],
  ['PRIVATE_PENSION_FUND', /^PaymentInfo\.PrivatePensionFund(?:\.Id)?$/],
  ['PRIVATE_PENSION_RATIO', /^PaymentInfo\.PrivatePensionFundRatio$/],
  ['PERIODS', /^Periods(?:\[\d+\])?$/],
  ['PERIOD_START', /^Periods\[\d+\]\.From$/],
  ['PERIOD_END', /^Periods\[\d+\]\.To$/],
  ['PERIOD_DAYS', /^Periods\[\d+\]\.Ratio$/],
  ['EMPLOYERS', /^Employers(?:\[\d+\])?$/],
  ['EMPLOYER_EMAIL', /^Employers\[\d+\]\.Email$/],
  ['EMPLOYER_ID', /^Employers\[\d+\]\.NationalRegistryId$/],
  ['EMPLOYER_APPROVER_ID', /^Employers\[\d+\]\.ApproverNationalRegistryId$/],
] as const

export const mapParentalLeaveFieldErrors = (
  errors: Record<string, string[]>,
): {
  codes: typeof fieldMappings[number][0][]
  hasUnknownFields: boolean
  labels: StaticTextObject[]
} => {
  const fields = Object.keys(errors).map(
    (field) => fieldMappings.find(([, pattern]) => pattern.test(field))?.[0],
  )
  const codes = fieldMappings
    .map(([code]) => code)
    .filter((code) => fields.includes(code))
  const hasUnknownFields = fields.some((code) => code === undefined)

  return {
    codes,
    hasUnknownFields,
    labels: codes.map((code) => vmstFieldLabels[code]),
  }
}

export const formatParentalLeaveFieldErrors = (
  fields: ReturnType<typeof mapParentalLeaveFieldErrors>,
  formatMessage: (
    descriptor: StaticTextObject,
    values?: Record<string, string>,
  ) => string,
): string => {
  const summary = formatMessage(errorMessages.vmstFieldValidation, {
    fields: fields.labels.map((label) => formatMessage(label)).join(' '),
  })

  return fields.hasUnknownFields
    ? `${summary} ${formatMessage(errorMessages.vmstUnknownFields)}`
    : summary
}

const rejectionMappings = [
  {
    code: 'PRIMARY_PARENT_APPLICATION_REQUIRED',
    pattern: /^Móðir þarf að stofna umsókn fyrst$/,
    message: errorMessages.vmstPrimaryParentRequired,
  },
  {
    code: 'INVALID_PERIOD_RATIO',
    pattern: /^Hlutfall \(ratio\) þarf að vera dagar \([^\r\n()]+\)$/,
    message: errorMessages.vmstPeriodDays,
  },
  {
    code: 'PERIOD_CAPACITY_EXCEEDED',
    pattern:
      /^[\d,.]+ dagar komast ekki fyrir á tímabilinu \d{4}-\d{2}-\d{2} - \d{4}-\d{2}-\d{2}$/,
    message: errorMessages.vmstPeriodCapacity,
  },
  {
    code: 'INVALID_DATE',
    pattern: /^Óþekkt dagsetning \([^\r\n()]+\)$/,
    message: errorMessages.vmstDate,
  },
  {
    code: 'BIRTH_DATE_REQUIRED',
    pattern: /^Engar upplýsingar um fæðingardag$/,
    message: errorMessages.vmstBirthDateRequired,
  },
  {
    code: 'PERIOD_START_TOO_EARLY',
    pattern:
      /^Orlof má ekki hefjast meir en mánuði fyrir fæðingardag [\d/]+ \([\d/]+\)$/,
    message: errorMessages.vmstPeriodTooEarly,
  },
  {
    code: 'PERIOD_END_TOO_LATE',
    pattern: /^Orlof verður að ljúka í síðasta lagi [\d/]+ \([\d/]+\)$/,
    message: errorMessages.vmstPeriodTooLate,
  },
  {
    code: 'INVALID_PERIOD_DAYS',
    pattern: /^Óþekktur dagafjöldi \([^\r\n()]+\)$/,
    message: errorMessages.vmstPeriodDays,
  },
  {
    code: 'INVALID_TAX_PERCENTAGE',
    pattern: /^Óþekkt skattprósenta \(-?\d+(?:[.,]\d+)?\)$/,
    message: errorMessages.vmstTaxPercentage,
  },
  {
    code: 'UNKNOWN_UNION',
    pattern: /^Óþekkt stéttarfélag \([^\r\n()]+\)$/,
    message: errorMessages.vmstUnion,
  },
  {
    code: 'INVALID_RIGHTS_DAYS',
    pattern:
      /^Óþekktur dagafjöldi í days \([^\r\n()]+\) fyrir applicationRight [^\r\n]+$/,
    message: errorMessages.vmstRightsDays,
  },
  {
    code: 'UNKNOWN_PENSION_FUND',
    pattern: /^Óþekkt lífeyrissjóður \([^\r\n()]+\)$/,
    message: errorMessages.vmstPensionFund,
  },
  {
    code: 'PRIVATE_PENSION_RATIO_WITHOUT_FUND',
    pattern:
      /^Prósenta \(-?\d+(?:[.,]\d+)?%\) fyrir séreignasjóð þarf að vera núll ef ekki er greitt í séreignarsjóð$/,
    message: errorMessages.vmstPrivatePensionRatio,
  },
] as const

export const mapParentalLeaveRejection = (message: string) =>
  rejectionMappings.find(({ pattern }) => pattern.test(message.trim()))
