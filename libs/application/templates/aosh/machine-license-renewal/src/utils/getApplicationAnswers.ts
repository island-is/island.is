import { getValueViaPath } from '@island.is/application/core'
import { Application } from '@island.is/application/types'
import { MachineLicenseRenewalAnswers } from '../lib/dataSchema'

type License = MachineLicenseRenewalAnswers['license']

export const getApplicationAnswers = (answers: Application['answers']) => {
  const applicantName = getValueViaPath<string>(answers, 'applicant.name')

  const applicantNationalId = getValueViaPath<string>(
    answers,
    'applicant.nationalId',
  )

  const applicantEmail = getValueViaPath<string>(answers, 'applicant.email')

  const applicantPhoneNumber = getValueViaPath<string>(
    answers,
    'applicant.phoneNumber',
  )

  const medicalCertificate =
    getValueViaPath<MachineLicenseRenewalAnswers['medicalCertificate']>(
      answers,
      'medicalCertificate',
    ) ?? []

  const newMedicalCertificate =
    getValueViaPath<MachineLicenseRenewalAnswers['newMedicalCertificate']>(
      answers,
      'newMedicalCertificate',
    ) ?? []

  const plasticCard = getValueViaPath<License['plasticCard']>(
    answers,
    'license.plasticCard',
  )

  const deliveryMethod = getValueViaPath<License['deliveryMethod']>(
    answers,
    'license.deliveryMethod',
  )

  const deliveryAddress = getValueViaPath<string>(answers, 'license.address')

  const deliveryPostalCode = getValueViaPath<string>(
    answers,
    'license.postalCode',
  )

  const deliveryRecipient = getValueViaPath<string>(
    answers,
    'license.recipient',
  )

  return {
    applicantName,
    applicantNationalId,
    applicantEmail,
    applicantPhoneNumber,
    medicalCertificate,
    newMedicalCertificate,
    plasticCard,
    deliveryMethod,
    deliveryAddress,
    deliveryPostalCode,
    deliveryRecipient,
  }
}
