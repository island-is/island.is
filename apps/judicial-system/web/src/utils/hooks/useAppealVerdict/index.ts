import { useCallback, useRef, useState } from 'react'

import type {
  AppealVerdict,
  UpdateAppealVerdictInput,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { toast } from '@island.is/judicial-system-web/src/utils/toast'

import { useClearAppealVerdictServiceDecisionConfirmationMutation } from './clearAppealVerdictServiceDecisionConfirmation.generated'
import { useConfirmAppealVerdictServiceDecisionMutation } from './confirmAppealVerdictServiceDecision.generated'
import { useSyncAppealVerdictServiceStatusesMutation } from './syncAppealVerdictServiceStatuses.generated'
import { useUpdateAppealVerdictMutation } from './updateAppealVerdict.generated'

export type UpdateAppealVerdictResult =
  | { kind: 'ok'; appealVerdict: AppealVerdict; superseded?: boolean }
  | { kind: 'fail' }
  | { kind: 'stale' }

const useAppealVerdict = () => {
  const [updateAppealVerdictMutation] = useUpdateAppealVerdictMutation()
  const [
    syncAppealVerdictServiceStatusesMutation,
    { loading: isSyncingAppealVerdictServiceStatuses },
  ] = useSyncAppealVerdictServiceStatusesMutation()
  const [
    confirmAppealVerdictServiceDecisionMutation,
    { loading: isConfirmingAppealVerdictServiceDecision },
  ] = useConfirmAppealVerdictServiceDecisionMutation()
  const [
    clearAppealVerdictServiceDecisionConfirmationMutation,
    { loading: isClearingAppealVerdictServiceDecisionConfirmation },
  ] = useClearAppealVerdictServiceDecisionConfirmationMutation()

  // Serialize writes per defendant so the latest choice is what both the UI
  // and the database keep after overlapping radio/checkbox clicks settle.
  // Same idea as useSerializedSave; kept here so the confirmed baseline can
  // also advance on confirm/status-sync (not only on field saves).
  const updateQueuesRef = useRef(new Map<string, Promise<void>>())
  const latestUpdateSeqRef = useRef(new Map<string, number>())
  const [pendingUpdateCount, setPendingUpdateCount] = useState(0)
  // Last server-confirmed row per defendant across update/confirm/sync. Failed
  // optimistic saves restore this so delivery fields from confirm/status sync
  // are not dropped.
  const confirmedAppealVerdictByDefendantIdRef = useRef(
    new Map<string, AppealVerdict | undefined>(),
  )

  const rememberConfirmedAppealVerdict = useCallback(
    (appealVerdict: AppealVerdict) => {
      if (!appealVerdict.defendantId) {
        return
      }

      confirmedAppealVerdictByDefendantIdRef.current.set(
        appealVerdict.defendantId,
        appealVerdict,
      )
    },
    [],
  )

  const seedConfirmedAppealVerdict = useCallback(
    (defendantId: string, appealVerdict: AppealVerdict | undefined) => {
      if (confirmedAppealVerdictByDefendantIdRef.current.has(defendantId)) {
        return
      }

      confirmedAppealVerdictByDefendantIdRef.current.set(
        defendantId,
        appealVerdict,
      )
    },
    [],
  )

  const getConfirmedAppealVerdict = useCallback((defendantId: string) => {
    return confirmedAppealVerdictByDefendantIdRef.current.get(defendantId)
  }, [])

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

          const isLatest = latestUpdateSeqRef.current.get(defendantId) === seq

          if (data?.updateAppealVerdict && !errors) {
            // A successful write still confirms the server row even when a
            // newer click superseded this response for the working case UI.
            rememberConfirmedAppealVerdict(data.updateAppealVerdict)

            return {
              kind: 'ok',
              appealVerdict: data.updateAppealVerdict,
              ...(!isLatest && { superseded: true }),
            }
          }

          if (!isLatest) {
            return { kind: 'stale' }
          }

          toast.error('Upp kom villa við að vista birtingarákvörðun')
          return { kind: 'fail' }
        } catch {
          if (latestUpdateSeqRef.current.get(defendantId) !== seq) {
            return { kind: 'stale' }
          }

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
    [rememberConfirmedAppealVerdict, updateAppealVerdictMutation],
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
          data.syncAppealVerdictServiceStatuses.forEach(
            rememberConfirmedAppealVerdict,
          )

          return data.syncAppealVerdictServiceStatuses
        }

        return undefined
      } catch {
        return undefined
      }
    },
    [
      isSyncingAppealVerdictServiceStatuses,
      rememberConfirmedAppealVerdict,
      syncAppealVerdictServiceStatusesMutation,
    ],
  )

  const confirmAppealVerdictServiceDecision = useCallback(
    async (caseId: string) => {
      try {
        if (isConfirmingAppealVerdictServiceDecision) {
          return undefined
        }

        const { data, errors } =
          await confirmAppealVerdictServiceDecisionMutation({
            variables: { input: { caseId } },
          })

        if (data?.confirmAppealVerdictServiceDecision && !errors) {
          data.confirmAppealVerdictServiceDecision.forEach(
            rememberConfirmedAppealVerdict,
          )

          return data.confirmAppealVerdictServiceDecision
        }

        toast.error('Upp kom villa við að staðfesta birtingarákvörðun')
        return undefined
      } catch {
        toast.error('Upp kom villa við að staðfesta birtingarákvörðun')
        return undefined
      }
    },
    [
      confirmAppealVerdictServiceDecisionMutation,
      isConfirmingAppealVerdictServiceDecision,
      rememberConfirmedAppealVerdict,
    ],
  )

  const clearAppealVerdictServiceDecisionConfirmation = useCallback(
    async (caseId: string) => {
      try {
        if (isClearingAppealVerdictServiceDecisionConfirmation) {
          return undefined
        }

        const { data, errors } =
          await clearAppealVerdictServiceDecisionConfirmationMutation({
            variables: { input: { caseId } },
          })

        if (data?.clearAppealVerdictServiceDecisionConfirmation && !errors) {
          data.clearAppealVerdictServiceDecisionConfirmation.forEach(
            rememberConfirmedAppealVerdict,
          )

          return data.clearAppealVerdictServiceDecisionConfirmation
        }

        toast.error('Upp kom villa við að leiðrétta birtingarákvörðun')
        return undefined
      } catch {
        toast.error('Upp kom villa við að leiðrétta birtingarákvörðun')
        return undefined
      }
    },
    [
      clearAppealVerdictServiceDecisionConfirmationMutation,
      isClearingAppealVerdictServiceDecisionConfirmation,
      rememberConfirmedAppealVerdict,
    ],
  )

  return {
    updateAppealVerdict,
    syncAppealVerdictServiceStatuses,
    confirmAppealVerdictServiceDecision,
    clearAppealVerdictServiceDecisionConfirmation,
    seedConfirmedAppealVerdict,
    getConfirmedAppealVerdict,
    isUpdatingAppealVerdict: pendingUpdateCount > 0,
    isSyncingAppealVerdictServiceStatuses,
    isConfirmingAppealVerdictServiceDecision,
    isClearingAppealVerdictServiceDecisionConfirmation,
  }
}

export default useAppealVerdict
