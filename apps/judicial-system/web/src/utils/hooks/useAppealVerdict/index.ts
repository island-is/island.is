import { useCallback } from 'react'

import type { UpdateAppealVerdictInput } from '@island.is/judicial-system-web/src/graphql/schema'
import { toast } from '@island.is/judicial-system-web/src/utils/toast'

import { useSendAppealVerdictToServiceMutation } from './sendAppealVerdictToService.generated'
import { useSyncAppealVerdictServiceStatusesMutation } from './syncAppealVerdictServiceStatuses.generated'
import { useUpdateAppealVerdictMutation } from './updateAppealVerdict.generated'

const useAppealVerdict = () => {
  const [updateAppealVerdictMutation, { loading: isUpdatingAppealVerdict }] =
    useUpdateAppealVerdictMutation()
  const [
    sendAppealVerdictToServiceMutation,
    { loading: isSendingAppealVerdictToService },
  ] = useSendAppealVerdictToServiceMutation()
  const [
    syncAppealVerdictServiceStatusesMutation,
    { loading: isSyncingAppealVerdictServiceStatuses },
  ] = useSyncAppealVerdictServiceStatusesMutation()

  const updateAppealVerdict = useCallback(
    async (input: UpdateAppealVerdictInput) => {
      try {
        // Do not block concurrent radio/checkbox saves; the UI updates
        // optimistically like district-court verdict service decisions.
        const { data, errors } = await updateAppealVerdictMutation({
          variables: { input },
        })

        if (data?.updateAppealVerdict && !errors) {
          return data.updateAppealVerdict
        }

        return undefined
      } catch {
        toast.error('Upp kom villa við að vista birtingarákvörðun')
        return undefined
      }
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
    isUpdatingAppealVerdict,
    isSendingAppealVerdictToService,
    isSyncingAppealVerdictServiceStatuses,
  }
}

export default useAppealVerdict
