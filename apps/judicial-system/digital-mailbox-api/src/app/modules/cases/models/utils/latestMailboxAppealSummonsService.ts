import { InternalCaseResponse } from '../internal/internalCase.response'

type AppealSummonsService = NonNullable<
  NonNullable<
    NonNullable<InternalCaseResponse['verdictAppealCase']>['appealSummonses']
  >[number]['services']
>[number]

// Keep a single source of truth for mailbox service presence:
// external police document must exist, and newest sent-to-service date wins.
export const latestMailboxAppealSummonsService = (
  internalCase: Pick<InternalCaseResponse, 'verdictAppealCase'>,
  matchesParty: (service: AppealSummonsService) => boolean,
): AppealSummonsService | undefined => {
  return (
    (internalCase.verdictAppealCase?.appealSummonses ?? [])
      .flatMap((summons) => summons.services ?? [])
      .filter(
        (service) =>
          Boolean(service.externalPoliceDocumentId) && matchesParty(service),
      )
      .sort(
        (a, b) =>
          new Date(b.sentToServiceDate).getTime() -
          new Date(a.sentToServiceDate).getTime(),
      )[0]
  )
}
