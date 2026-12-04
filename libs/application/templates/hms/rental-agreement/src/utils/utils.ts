import format from 'date-fns/format'
import addMonths from 'date-fns/addMonths'
import endOfMonth from 'date-fns/endOfMonth'
import parse from 'date-fns/parse'
import startOfDay from 'date-fns/startOfDay'
import parseISO from 'date-fns/parseISO'
import is from 'date-fns/locale/is'
import { parsePhoneNumberFromString } from 'libphonenumber-js'
import { EMAIL_REGEX, getValueViaPath } from '@island.is/application/core'
import {
  Application,
  ExternalData,
  RepeaterItem,
  RepeaterOptionValue,
  StateLifeCycle,
  TableRepeaterField,
} from '@island.is/application/types'
import {
  ApplicantsInfo,
  BankAccount,
  ConsumerIndexItem,
  PropertyUnit,
} from '../shared'

import * as m from '../lib/messages'
import { ApplicantsRole } from './enums'
import { isRunningOnEnvironment } from '@island.is/shared/utils'

export const SPECIALPROVISIONS_DESCRIPTION_MAXLENGTH = 1500
export const minChangedUnitSize = 3
export const maxChangedUnitSize = 500
export const EARLIEST_RENTAL_PERIOD_START_DATE = new Date(2023, 0, 1)
export const GUARANTEED_RENTAL_PERIOD_START_MONTHS_AHEAD = 1
export const MAX_RENTAL_PERIOD_START_MONTHS_AHEAD = 2

export const parseConsumerIndexMonth = (month: unknown): Date | undefined => {
  if (typeof month !== 'string') return undefined

  if (month.includes('T')) {
    const parsed = new Date(month)
    return isFinite(parsed.getTime())
      ? new Date(parsed.getUTCFullYear(), parsed.getUTCMonth(), 1)
      : undefined
  }

  const parsed = parse(month, 'yyyyMMM', new Date(), { locale: is })
  return isFinite(parsed.getTime())
    ? new Date(parsed.getFullYear(), parsed.getMonth(), 1)
    : undefined
}

export const getLatestPublishedIndexMonth = (
  externalData?: ExternalData,
): Date | undefined => {
  if (externalData?.consumerIndex?.status !== 'success') return undefined

  const consumerIndex = externalData.consumerIndex.data

  if (!Array.isArray(consumerIndex)) return undefined

  return (consumerIndex as Array<ConsumerIndexItem | null | undefined>)
    .map((item) => parseConsumerIndexMonth(item?.month))
    .filter((month): month is Date => month !== undefined)
    .reduce<Date | undefined>(
      (latest, month) => (!latest || month > latest ? month : latest),
      undefined,
    )
}

export const getLatestRentalPeriodStartDate = (
  externalData?: ExternalData,
  now: Date = new Date(),
) => {
  // The limit before the index rule: one month from today. A draft's index
  // data can go stale while it stays in DRAFT, so the published months only
  // ever extend this, and a month the draft's data lacks is never added.
  const guaranteed = startOfDay(
    addMonths(now, GUARANTEED_RENTAL_PERIOD_START_MONTHS_AHEAD),
  )
  const ceiling = endOfMonth(
    addMonths(now, MAX_RENTAL_PERIOD_START_MONTHS_AHEAD),
  )
  const publishedIndexMonth = getLatestPublishedIndexMonth(externalData)
  const latest = publishedIndexMonth
    ? endOfMonth(publishedIndexMonth)
    : guaranteed

  if (latest < guaranteed) return guaranteed
  if (latest > ceiling) return startOfDay(ceiling)

  return startOfDay(latest)
}

// The picker saves yyyy-MM-dd. Anything else is rejected rather than read:
// parseISO also takes forms like ordinal dates (2026-012), which new Date()
// in the HMS mapping reads as a different, later day.
const parseStoredStartDate = (startDate: string): Date | undefined => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return undefined
  const start = parseISO(startDate)
  return isFinite(start.getTime()) ? start : undefined
}

export const isRentalPeriodStartDateTooFarAhead = (
  startDate: string | undefined,
  externalData?: ExternalData,
  now: Date = new Date(),
) => {
  if (!startDate) return false
  const start = parseStoredStartDate(startDate)
  if (!start) return true
  return startOfDay(start) > getLatestRentalPeriodStartDate(externalData, now)
}

export const isRentalPeriodStartDateBeyondCeiling = (
  startDate: string | undefined,
  now: Date = new Date(),
) => {
  if (!startDate) return false
  const start = parseStoredStartDate(startDate)
  if (!start) return true
  const ceiling = startOfDay(
    endOfMonth(addMonths(now, MAX_RENTAL_PERIOD_START_MONTHS_AHEAD)),
  )
  return startOfDay(start) > ceiling
}

export const pruneAfterDays = (Days: number): StateLifeCycle => {
  return {
    shouldBeListed: false,
    shouldBePruned: true,
    whenToPrune: Days * 24 * 3600 * 1000,
  }
}

export const validateEmail = (value: string) => {
  return EMAIL_REGEX.test(value)
}

export const insertAt = (str: string, sub: string, pos: number) =>
  `${str.slice(0, pos)}${sub}${str.slice(pos)}`

export const formatNationalId = (nationalId: string) =>
  insertAt(nationalId.replace('-', ''), '-', 6) || '-'

export const formatDate = (date: string) => {
  return format(parseISO(date), 'dd.MM.yyyy', {
    locale: is,
  })
}

export const isValidMeterNumber = (value: string) => {
  const meterNumberRegex = /^[0-9]{1,20}$/
  return meterNumberRegex.test(value)
}

export const isValidMeterStatus = (value: string) => {
  const meterStatusRegex = /^[0-9]{1,10}(\.[0-9])?$/
  return meterStatusRegex.test(value)
}

export const isValidPhoneNumber = (phoneNumber: string) => {
  const phone = parsePhoneNumberFromString(phoneNumber, 'IS')
  if (isRunningOnEnvironment('local') || isRunningOnEnvironment('dev')) {
    return !!phone
  } else {
    return phone && phone.isValid()
  }
}

export const isValidMobileNumber = (phoneNumber: string) => {
  const phone = parsePhoneNumberFromString(phoneNumber, 'IS')
  if (isRunningOnEnvironment('local') || isRunningOnEnvironment('dev')) {
    return !!phone && /^[06-8]/.test(String(phone?.nationalNumber))
  } else {
    return (
      phone && phone.isValid() && /^[6-8]/.test(String(phone?.nationalNumber))
    )
  }
}

export const formatPhoneNumber = (phoneNumber: string): string => {
  const phone = parsePhoneNumberFromString(phoneNumber, 'IS')
  return phone?.formatNational() || phoneNumber
}

export const formatBankInfo = (bankInfo: BankAccount) => {
  return `${bankInfo.bankNumber}-${bankInfo.ledger}-${bankInfo.accountNumber}`
}

export const hasDuplicateApplicants = (
  applicants: ApplicantsInfo[] = [],
): boolean => {
  const seen = new Set<string>()

  for (const applicant of applicants) {
    if (seen.has(applicant.nationalIdWithName.nationalId)) {
      return true
    }
    seen.add(applicant.nationalIdWithName.nationalId)
  }

  return false
}

export const parseCurrency = (value: string): number | undefined => {
  const numeric = value.replace(/[^\d]/g, '')
  return numeric ? Number(numeric) : undefined
}

export const getRentalPropertySize = (units: PropertyUnit[]) =>
  units.reduce(
    (total, unit) =>
      total +
      (unit.changedSize && unit.changedSize !== 0
        ? unit.changedSize
        : unit.size || 0),
    0,
  )

export const applicantTableFields: Record<string, RepeaterItem> = {
  nationalIdWithName: {
    component: 'nationalIdWithName',
    required: true,
    searchCompanies: false,
  },
  phone: {
    component: 'phone',
    required: true,
    label: m.misc.phoneNumber,
    enableCountrySelector: false,
    width: 'half',
  },
  email: {
    component: 'input',
    required: true,
    label: m.misc.email,
    type: 'email',
    width: 'half',
  },
  address: {
    component: 'input',
    required: true,
    label: m.misc.address,
    width: 'full',
  },
}

export const landLordInfoTableFields: Record<string, RepeaterItem> = {
  nationalIdWithName: {
    component: 'nationalIdWithName',
    required: true,
    searchCompanies: false,
  },
  phone: {
    component: 'phone',
    required: true,
    label: m.misc.phoneNumber,
    enableCountrySelector: false,
    width: 'half',
  },
  email: {
    component: 'input',
    required: true,
    label: m.misc.email,
    type: 'email',
    width: 'half',
  },
  address: {
    component: 'input',
    required: true,
    label: m.misc.address,
    width: 'full',
  },
}

export const applicantTableConfig: TableRepeaterField['table'] = {
  columns: [
    { header: m.misc.fullName, value: 'name' },
    {
      header: m.misc.phoneNumber,
      value: ({ row }) => row.phone && formatPhoneNumber(row.phone),
    },
    {
      header: m.misc.nationalId,
      value: ({ row }) => row.nationalId && formatNationalId(row.nationalId),
    },
    { header: m.misc.email, value: 'email' },
    { header: m.misc.address, value: 'address' },
  ],
}

export const landlordTableConfig: TableRepeaterField['table'] = {
  columns: [
    { header: m.misc.fullName, value: 'name' },
    {
      header: m.misc.phoneNumber,
      value: ({ row }) => row.phone && formatPhoneNumber(row.phone),
    },
    {
      header: m.misc.nationalId,
      value: ({ row }) => row.nationalId && formatNationalId(row.nationalId),
    },
    { header: m.misc.email, value: 'email' },
    { header: m.misc.address, value: 'address' },
    {
      header: m.landlordAndTenantDetails.representativeLabel,
      value: 'isRepresentative',
    },
  ],
}

export const toISK = (v: unknown): number => {
  if (typeof v === 'number') return v
  const digits = String(v ?? '0').replace(/\D/g, '')
  return Number(digits || 0)
}

export const isFasteignaNr = (searchTerm: string): boolean => {
  return /^(?:[fF]\d*|\d+)$/.test(searchTerm)
}

// Takes in a propertyId string, removes the f or F prefix and returns is as a number
export const cleanupSearch = (searchTerm: string): number | null => {
  if (!searchTerm) return 0
  const cleanedTerm = searchTerm.replace(/^f|^F/, '')
  const numberValue = parseInt(cleanedTerm, 10)
  return isNaN(numberValue) ? null : numberValue
}

type StoredValueUnits = {
  units?: PropertyUnit[]
}

type RestoreValueType = 'checked' | 'numOfRooms' | 'changedSize' | 'expanded'

export const restoreValueBoolean = (
  storedValue: StoredValueUnits,
  valueType: RestoreValueType,
) => {
  if (!storedValue?.units) return {}
  return storedValue.units.reduce(
    (acc: Record<string, boolean>, unit: PropertyUnit) => {
      const { propertyCode, unitCode, checked } = unit

      if (valueType === 'expanded') {
        if (checked && propertyCode) {
          acc[propertyCode] = true
        }
      } else if (valueType === 'checked') {
        const unitKey = `${propertyCode}_${unitCode}`
        acc[unitKey] = checked || false
      }

      return acc
    },
    {} as Record<string, boolean>,
  )
}

export const restoreValueNumber = (
  storedValue: StoredValueUnits,
  valueType: RestoreValueType,
) => {
  if (!storedValue?.units) return {}
  return storedValue.units.reduce(
    (acc: Record<string, number>, unit: PropertyUnit) => {
      const { propertyCode, unitCode, numOfRooms, changedSize } = unit

      if (valueType === 'numOfRooms') {
        const unitKey = `${propertyCode}_${unitCode}`
        acc[unitKey] = numOfRooms || 0
      } else if (valueType === 'changedSize') {
        const unitKey = `${propertyCode}_${unitCode}`
        acc[unitKey] = changedSize || 0
      }

      return acc
    },
    {} as Record<string, number>,
  )
}

export const isValidInteger = (value: string): boolean => {
  return /^\d*$/.test(value)
}

export const isValidDecimal = (value: string): boolean => {
  return /^\d*\.?\d*$/.test(value)
}

export const onlyCharacters = async (
  optionValue: RepeaterOptionValue,
  id: string,
) => {
  if (typeof optionValue !== 'string') {
    return [{ key: id, value: optionValue }]
  }

  const filteredValue = optionValue?.replace(
    /[^a-zA-ZáéíóúýþæðöÁÉÍÓÚÝÞÆÐÖ.\s]/g,
    '',
  )

  return [{ key: id, value: filteredValue }]
}

export const staticPartyTableData = (
  application: Application,
  role: ApplicantsRole,
) => {
  const { answers, externalData } = application
  const applicantRole = getValueViaPath<string>(
    answers,
    'assignApplicantParty.applicantsRole',
  )
  const fullName = getValueViaPath<string>(answers, 'applicant.name')
  const nationalId = getValueViaPath<string>(answers, 'applicant.nationalId')
  const email = getValueViaPath<string>(answers, 'applicant.email')
  const phone = getValueViaPath<string>(answers, 'applicant.phoneNumber')
  const address = getValueViaPath<string>(answers, 'applicant.address')

  if (
    getValueViaPath<string>(externalData, 'identity.data.type') === 'company' &&
    role === ApplicantsRole.LANDLORD
  ) {
    return [
      {
        name: fullName ?? '',
        phone: formatPhoneNumber(phone ?? ''),
        nationalId: formatNationalId(nationalId ?? ''),
        email: email ?? '',
        address: address ?? '',
      },
    ]
  }

  if (applicantRole !== role) {
    return []
  }

  return [
    {
      name: fullName ?? '',
      phone: formatPhoneNumber(phone ?? ''),
      nationalId: formatNationalId(nationalId ?? ''),
      email: email ?? '',
      address: address ?? '',
    },
  ]
}
