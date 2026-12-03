import { InternalCaseResponse } from './internal/internalCase.response'

// A Landsréttur verdict is only in the mailbox once the police hold the
// document, and there is nothing to show before the Court of Appeals has ruled.
export const getAppealVerdictAvailabilityError = (
  caseData: Pick<
    InternalCaseResponse,
    'id' | 'defendants' | 'verdictAppealCase'
  >,
  nationalId: string,
): string | undefined => {
  const defendant =
    caseData.defendants?.find((def) => def.nationalId === nationalId) ||
    caseData.defendants?.[0]

  if (!defendant?.appealVerdict?.externalPoliceDocumentId) {
    return `Appeal verdict is not available for case ${caseData.id}`
  }

  if (!caseData.verdictAppealCase?.appealRulingDate) {
    return `Appeal verdict has not been issued for case ${caseData.id}`
  }

  return undefined
}
