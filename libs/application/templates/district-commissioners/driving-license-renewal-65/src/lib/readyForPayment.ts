import { getValueViaPath, NO, YES } from '@island.is/application/core'
import { ExternalData, FormValue } from '@island.is/application/types'
import { Pickup, RenewalType, RLS_QUALITY_PHOTO } from './constants'
import { isEligible } from './eligibility'
import {
  healthDeclarationQuestions,
  isRenewingWithoutHealthCertificate,
  mustRenewWithHealthCertificate,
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
  mustRenewWithHealthCertificate(answers, externalData) ||
  Object.values<string>(RenewalType).includes(
    getValueViaPath<string>(answers, 'renewalType') ?? '',
  )

const hasAnsweredHealthDeclaration = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  !isRenewingWithoutHealthCertificate(answers, externalData) ||
  healthDeclarationQuestions.every((question) =>
    [YES, NO].includes(
      getValueViaPath<string>(answers, `healthDeclaration.${question}`) ?? '',
    ),
  )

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

/**
 * The guard on PAYMENT out of draft. Each save is validated alone against
 * the partial schema, so this re-checks, on the server, everything the
 * application needs before a charge is created: eligibility, the applicant's
 * contact details, a usable photo, the renewal branch and its answers, the
 * health certificate when one is needed, and delivery.
 */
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
