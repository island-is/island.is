import { useCallback, useRef, useState } from 'react'

import type {
  AppealVerdict,
  UpdateAppealVerdictInput,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { toast } from '@island.is/judicial-system-web/src/utils/toast'

import { useSendAppealVerdictToServiceMutation } from './sendAppealVerdictToService.generated'
import { useSyncAppealVerdictServiceStatusesMutation } from './syncAppealVerdictServiceStatuses.generated'
import { useUpdateAppealVerdictMutation } from './updateAppealVerdict.generated'

type UpdateAppealVerdictResult =
  | { kind: 'ok'; appealVerdict: AppealVerdict }
  | { kind: 'fail' }
  | { kind: 'stale' }

const useAppealVerdict = () => {
  const [updateAppealVerdictMutation] = useUpdateAppealVerdictMutation()
  const [
    sendAppealVerdictToServiceMutation,
    { loading: isSendingAppealVerdictToService },
  ] = useSendAppealVerdictToServiceMutation()
  const [
    syncAppealVerdictServiceStatusesMutation,
    { loading: isSyncingAppealVerdictServiceStatuses },
  ] = useSyncAppealVerdictServiceStatusesMutation()

  // Serialize writes per defendant so the latest choice is what both the UI
  // and the database keep after overlapping radio/checkbox clicks settle.
  const updateQueuesRef = useRef(new Map<string, Promise<void>>())
  const latestUpdateSeqRef = useRef(new Map<string, number>())
  const [pendingUpdateCount, setPendingUpdateCount] = useState(0)

  const updateAppealVerdict = useCallback(
    (input: UpdateAppealVerdictInput): Promise<UpdateAppealVerdictResult> => {
      const defendantId = input.defendantId
      const seq = (latestUpdateSeqRef.current.get(defendantId) ?? 0) + 1
      latestUpdateSeqRef.current.set(defendantId, seq)

      setPendingUpdateCount((count) => count + 1)

      const run = async (): Promise<UpdateAppealVerdictResult> => {
        try {
          const { data, errors } = await updateAppealVerdictMutation({
            variables: { input },
          })

          if (latestUpdateSeqRef.current.get(defendantId) !== seq) {
            return { kind: 'stale' }
          }

          if (data?.updateAppealVerdict && !errors) {
            return { kind: 'ok', appealVerdict: data.updateAppealVerdict }
          }

          return { kind: 'fail' }
        } catch {
          toast.error('Upp kom villa við að vista birtingarákvörðun')
          return { kind: 'fail' }
        } finally {
          setPendingUpdateCount((count) => count - 1)
        }
      }

      const previous =
        updateQueuesRef.current.get(defendantId) ?? Promise.resolve()
      const next = previous.then(run, run)
      updateQueuesRef.current.set(
        defendantId,
        next.then(
          () => undefined,
          () => undefined,
        ),
      )

      return next
    },
    [updateAppealVerdictMutation],
  )

  const sendAppealVerdictToService = useCallback(
    async (caseId: string, defendantIds: string[]) => {
      try {
        if (isSendingAppealVerdictToService) {
          return undefined
        }

        const { data, errors } = await sendAppealVerdictToServiceMutation({
          variables: { input: { caseId, defendantIds } },
        })

        if (data?.sendAppealVerdictToService && !errors) {
          return data.sendAppealVerdictToService
        }

        return undefined
      } catch {
        toast.error('Upp kom villa við að senda dóm Landsréttar í birtingu')
        return undefined
      }
    },
    [sendAppealVerdictToServiceMutation, isSendingAppealVerdictToService],
  )

  // Called in the background (e.g. when an overview loads), so failures are
  // swallowed instead of toasting on every page load.
  const syncAppealVerdictServiceStatuses = useCallback(
    async (caseId: string) => {
      try {
        if (isSyncingAppealVerdictServiceStatuses) {
          return undefined
        }

        const { data, errors } = await syncAppealVerdictServiceStatusesMutation(
          { variables: { input: { caseId } } },
        )

        if (data?.syncAppealVerdictServiceStatuses && !errors) {
          return data.syncAppealVerdictServiceStatuses
        }

        return undefined
      } catch {
        return undefined
      }
    },
    [
      syncAppealVerdictServiceStatusesMutation,
      isSyncingAppealVerdictServiceStatuses,
    ],
  )

  return {
    updateAppealVerdict,
    sendAppealVerdictToService,
    syncAppealVerdictServiceStatuses,
    isUpdatingAppealVerdict: pendingUpdateCount > 0,
    isSendingAppealVerdictToService,
    isSyncingAppealVerdictServiceStatuses,
  }
}

export default useAppealVerdict
