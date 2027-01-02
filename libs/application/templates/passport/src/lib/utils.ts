import {
  ExternalData,
  FormValue,
  PaymentCatalogItem,
} from '@island.is/application/types'
import {
  IdentityDocumentData,
  PassportChargeCodes,
  Passport,
  PersonalInfo,
  Service,
  Services,
} from './constants'
import { getValueViaPath, YES } from '@island.is/application/core'

export const getCurrencyString = (n: number) =>
  n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr.'

export const getChildPassport = (
  answers: FormValue,
  externalData: ExternalData,
) => {
  return (
    externalData.identityDocument?.data as IdentityDocumentData
  )?.childPassports?.find((child) => {
    return (
      child.childNationalId === (answers.passport as Passport)?.childPassport
    )
  })
}
export const hasSecondGuardian = (
  answers: FormValue,
  externalData: ExternalData,
) => {
  const child = getChildPassport(answers, externalData)
  return !!child?.secondParent
}

export const needAssignment = (
  answers: FormValue,
  externalData: ExternalData,
) => {
  const userHasPassport = (answers.passport as Passport).userPassport !== ''
  const thereIsSecondGuardian = hasSecondGuardian(answers, externalData)

  return !userHasPassport && thereIsSecondGuardian
}

export const hasDiscount = (
  answers: FormValue,
  externalData: ExternalData,
  verifiedHasDiscount?: boolean,
) => {
  if (typeof verifiedHasDiscount === 'boolean') {
    return verifiedHasDiscount
  }

  const passport = answers.passport as Passport | undefined
  const userPassport = !!passport?.userPassport
  const selectedChild = getChildPassport(answers, externalData)
  const isChildPassport =
    !userPassport && !!passport?.childPassport && !!selectedChild
  const personalInfo = answers.personalInfo as PersonalInfo | undefined
  const hasDisabilityDiscount =
    userPassport &&
    !!personalInfo?.disabilityCheckbox?.includes(YES) &&
    !!personalInfo?.hasDisabilityLicense
  const age = (
    externalData.nationalRegistry?.data as {
      age?: number
    }
  )?.age
  const isElder = age ? age >= 67 : false
  return hasDisabilityDiscount || isChildPassport || isElder
}

export const getChargeCode = (
  answers: FormValue,
  externalData: ExternalData,
  type?: string,
  verifiedHasDiscount?: boolean,
): string => {
  const withDiscount = hasDiscount(
    answers,
    externalData,
    verifiedHasDiscount,
  )

  const serviceType = type ? type : (answers.service as Service).type

  const chargeCode = withDiscount
    ? serviceType === Services.REGULAR
      ? PassportChargeCodes.DISCOUNT_REGULAR
      : PassportChargeCodes.DISCOUNT_EXPRESS
    : serviceType === Services.REGULAR
    ? PassportChargeCodes.REGULAR
    : PassportChargeCodes.EXPRESS

  return chargeCode
}

export const getPrice = (
  externalData: ExternalData,
  chargeCode: string,
): string => {
  const chargeItems = getValueViaPath(
    externalData,
    'payment.data',
  ) as PaymentCatalogItem[]

  const chargeItem = chargeItems.find(
    (item) => item.chargeItemCode === chargeCode,
  )

  return getCurrencyString(chargeItem?.priceAmount || 0)
}
