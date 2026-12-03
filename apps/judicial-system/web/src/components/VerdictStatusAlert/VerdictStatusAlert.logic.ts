import type { Verdict } from '@island.is/judicial-system-web/src/graphql/schema'
import { VerdictServiceStatus } from '@island.is/judicial-system-web/src/graphql/schema'
import { isVerdictServiceStatusFetchedFromPolice } from '@island.is/judicial-system-web/src/utils/hooks/useVerdict/useVerdict.logic'

export enum VerdictStatusAlertKind {
  SERVED_IN_LEGAL_PAPER = 'SERVED_IN_LEGAL_PAPER',
  SERVED = 'SERVED',
  IN_SERVICE = 'IN_SERVICE',
}

export const getVerdictStatusAlertKind = (
  verdict: Verdict,
  verdictDeliveredToNationalCommissionersOffice?: string | null,
): VerdictStatusAlertKind | undefined => {
  // A NOT_APPLICABLE verdict without a service date is deprecated and gets no
  // alert.
  const isDeprecatedVerdict =
    verdict.serviceStatus === VerdictServiceStatus.NOT_APPLICABLE &&
    !verdict.serviceDate

  if (isDeprecatedVerdict) {
    return undefined
  }

  if (verdict.serviceDate && verdict.serviceStatus) {
    return verdict.serviceStatus === VerdictServiceStatus.LEGAL_PAPER
      ? VerdictStatusAlertKind.SERVED_IN_LEGAL_PAPER
      : VerdictStatusAlertKind.SERVED
  }

  if (
    verdictDeliveredToNationalCommissionersOffice &&
    verdict.externalPoliceDocumentId &&
    !verdict.serviceDate
  ) {
    return VerdictStatusAlertKind.IN_SERVICE
  }

  return undefined
}

// When the service status is fetched from the police the outcome is not known
// up front, and the alert shows loading dots meanwhile.
export const mayShowVerdictStatusAlert = (verdict: Verdict): boolean =>
  isVerdictServiceStatusFetchedFromPolice(verdict) ||
  getVerdictStatusAlertKind(
    verdict,
    verdict.verdictDeliveredToNationalCommissionersOffice,
  ) !== undefined
