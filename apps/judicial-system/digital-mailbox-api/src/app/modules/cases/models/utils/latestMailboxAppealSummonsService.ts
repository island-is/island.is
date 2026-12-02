import { InternalCaseResponse } from '../internal/internalCase.response'

type AppealSummonsService = {
  defendantId?: string
  civilClaimantId?: string
  sentToServiceDate: Date
  externalPoliceDocumentId?: string
  serviceStatus?: string
}

// Keep a single source of truth for mailbox service presence:
// external police document must exist, and newest sent-to-service date wins.
export const latestMailboxAppealSummonsService = <
  TService extends AppealSummonsService,
>(
  internalCase: Pick<InternalCaseResponse, 'verdictAppealCase'>,
  matchesParty: (service: TService) => boolean,
): TService | undefined => {
  return (
    (internalCase.verdictAppealCase?.appealSummonses ?? [])
      .flatMap((summons) => summons.services ?? [])
      .filter(
        (service): service is TService =>
          Boolean(service.externalPoliceDocumentId) && matchesParty(service),
      )
      .sort(
        (a, b) =>
          new Date(b.sentToServiceDate).getTime() -
          new Date(a.sentToServiceDate).getTime(),
      )[0]
  )
}
