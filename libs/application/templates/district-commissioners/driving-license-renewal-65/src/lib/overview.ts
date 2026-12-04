import { ExternalData, FormValue } from '@island.is/application/types'
import { m } from './messages'
import {
  answeredAllHealthQuestions,
  declarationRequiresHealthCertificate,
  isRenewingWithHealthCertificate,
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
