import { ExternalData, FormValue } from '@island.is/application/types'
import { m } from './messages'
import {
  answeredAllHealthQuestions,
  declarationRequiresHealthCertificate,
  declarationScreenAsksForHealthCertificate,
  isRenewingWithHealthCertificate,
  mustRenewWithHealthCertificate,
} from './health'

/** The overview's health declaration row: answered, and whether it asks for a certificate. */
export const healthDeclarationOverview = (
  answers: FormValue,
  externalData: ExternalData,
) => {
  if (!answeredAllHealthQuestions(answers)) {
    return m.overviewHealthDeclarationIncomplete
  }
  return declarationRequiresHealthCertificate(answers, externalData)
    ? m.overviewHealthDeclarationNeedsCertificate
    : m.overviewHealthDeclarationAnswered
}

/**
 * The overview's renewal row: whether a certificate is sent, and why. It
 * agrees with the certificate row below it, which shows whenever
 * needsHealthCertificate is true.
 */
export const renewalOverview = (
  answers: FormValue,
  externalData: ExternalData,
) => {
  if (mustRenewWithHealthCertificate(answers, externalData)) {
    return m.overviewRenewalRequiredByAge
  }
  if (isRenewingWithHealthCertificate(answers, externalData)) {
    return m.overviewRenewalWithCertificate
  }
  if (declarationScreenAsksForHealthCertificate(answers, externalData)) {
    return m.overviewRenewalCertificateForDeclaration
  }
  return m.overviewRenewalWithoutCertificate
}

/**
 * The overview's rights row, for applicants with extended rights: only
 * renewing with a certificate keeps them. A certificate sent because of the
 * health declaration does not.
 */
export const rightsRenewedOverview = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  isRenewingWithHealthCertificate(answers, externalData)
    ? m.overviewRightsGeneralAndExtended
    : m.overviewRightsGeneralOnly
