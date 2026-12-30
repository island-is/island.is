import { getValueViaPath } from '@island.is/application/core'
import { ExternalData, FormValue } from '@island.is/application/types'
import { Pickup, RenewalType, RLS_QUALITY_PHOTO } from './constants'
import { isEligible } from './eligibility'
import {
  answersHealthDeclaration,
  choosesRenewalType,
  answeredAllHealthQuestions,
  needsHealthCertificate,
} from './health'
import { getFacialPhotos, hasUsableRlsQualityPhoto } from './photo'

const isFilled = (value: unknown) =>
  typeof value === 'string' && value.trim().length > 0

const hasSelectedUsablePhoto = (
  answers: FormValue,
  externalData: ExternalData,
) => {
  const selected = getValueViaPath<string>(answers, 'selectLicensePhoto')
  if (!selected) return false
  if (selected === RLS_QUALITY_PHOTO) {
    return hasUsableRlsQualityPhoto(externalData)
  }
  return getFacialPhotos(externalData).some(
    ({ biometricId }) => biometricId === selected,
  )
}

const hasRenewalType = (answers: FormValue, externalData: ExternalData) =>
  !choosesRenewalType(answers, externalData) ||
  Object.values<string>(RenewalType).includes(
    getValueViaPath<string>(answers, 'renewalType') ?? '',
  )

const hasAnsweredHealthDeclaration = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  !answersHealthDeclaration(answers, externalData) ||
  answeredAllHealthQuestions(answers)

export const hasHealthCertificateIfNeeded = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  !needsHealthCertificate(answers, externalData) ||
  (getValueViaPath<unknown[]>(answers, 'healthCertificate') ?? []).length > 0

const hasDelivery = (answers: FormValue) => {
  const method = getValueViaPath<string>(answers, 'delivery.deliveryMethod')
  if (method === Pickup.POST) return true
  return (
    method === Pickup.DISTRICT &&
    isFilled(getValueViaPath(answers, 'delivery.jurisdiction'))
  )
}

// The PAYMENT guard: saves are validated one at a time, so check everything
// before the charge is created.
export const isReadyForPayment = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  isEligible(externalData, answers) &&
  isFilled(getValueViaPath(answers, 'email')) &&
  isFilled(getValueViaPath(answers, 'phone')) &&
  hasSelectedUsablePhoto(answers, externalData) &&
  hasRenewalType(answers, externalData) &&
  hasAnsweredHealthDeclaration(answers, externalData) &&
  hasHealthCertificateIfNeeded(answers, externalData) &&
  hasDelivery(answers)
