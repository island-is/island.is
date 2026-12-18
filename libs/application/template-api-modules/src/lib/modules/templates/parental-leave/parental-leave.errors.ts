import { errorMessages } from '@island.is/application/templates/parental-leave'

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
