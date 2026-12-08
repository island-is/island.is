import { AppealVerdict } from '../repository'

export const getLatestAppealVerdict = <
  T extends Pick<Partial<AppealVerdict>, 'created'>,
>(
  appealVerdicts: T[] | undefined,
): T | undefined => {
  if (!appealVerdicts || appealVerdicts.length === 0) {
    return undefined
  }

  return appealVerdicts.reduce((latest, appealVerdict) => {
    const latestCreated = latest.created?.getTime() ?? 0
    const appealVerdictCreated = appealVerdict.created?.getTime() ?? 0

    return appealVerdictCreated > latestCreated ? appealVerdict : latest
  }, appealVerdicts[0])
}
