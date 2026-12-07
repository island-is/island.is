import type { Verdict } from '@island.is/judicial-system-web/src/graphql/schema'

// A verdict handed to the police has its service status fetched from them
// until a status has been recorded.
export const isVerdictServiceStatusFetchedFromPolice = (
  verdict?: Verdict,
): boolean =>
  Boolean(verdict?.externalPoliceDocumentId) && !verdict?.serviceStatus
