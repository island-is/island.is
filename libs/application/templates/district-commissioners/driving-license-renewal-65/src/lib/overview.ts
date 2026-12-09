import { ExternalData, FormValue } from '@island.is/application/types'
import { m } from './messages'
import {
  answeredAllHealthQuestions,
  declarationRequiresHealthCertificate,
  isRenewingWithHealthCertificate,
} from './health'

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

// A certificate sent only for the declaration does not keep extended rights.
export const rightsRenewedOverview = (
  answers: FormValue,
  externalData: ExternalData,
) =>
  isRenewingWithHealthCertificate(answers, externalData)
    ? m.overviewRightsGeneralAndExtended
    : m.overviewRightsGeneralOnly
