import type { Dispatch, SetStateAction } from 'react'
import { useCallback, useRef, useState } from 'react'

import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import type {
  AppealVerdict,
  UpdateAppealVerdictAcquittalInput,
  UpdateAppealVerdictInput,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { toast } from '@island.is/judicial-system-web/src/utils/toast'

import { useClearAppealVerdictServiceDecisionConfirmationMutation } from './clearAppealVerdictServiceDecisionConfirmation.generated'
import { useConfirmAppealVerdictServiceDecisionMutation } from './confirmAppealVerdictServiceDecision.generated'
import { useSendAppealVerdictToServiceMutation } from './sendAppealVerdictToService.generated'
import { useSyncAppealVerdictServiceStatusesMutation } from './syncAppealVerdictServiceStatuses.generated'
import { useUpdateAppealVerdictMutation } from './updateAppealVerdict.generated'
import { useUpdateAppealVerdictAcquittalMutation } from './updateAppealVerdictAcquittal.generated'

type UpdateAppealVerdictResult =
  | { kind: 'ok'; appealVerdict: AppealVerdict; superseded?: boolean }
  | { kind: 'fail' }
  | { kind: 'stale' }

// A defendant has at most one court of appeals verdict, so the row the server
// returns replaces whatever the working case holds for the defendant.
const setDefendantAppealVerdict = (
  appealVerdict: Pick<
    AppealVerdict,
    'id' | 'defendantId' | 'isAcquittedByPublicProsecutionOffice'
  >,
  setWorkingCase: Dispatch<SetStateAction<WorkingCase>>,
) =>
  setWorkingCase((prevWorkingCase) => {
    if (!prevWorkingCase.defendants) {
      return prevWorkingCase
    }

    return {
      ...prevWorkingCase,
      defendants: prevWorkingCase.defendants.map((defendant) =>
        defendant.id === appealVerdict.defendantId
          ? {
              ...defendant,
              appealVerdicts: [
                {
                  ...defendant.appealVerdicts?.[0],
                  ...appealVerdict,
                },
              ],
            }
          : defendant,
      ),
    }
  })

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
  // also advance on send/status-sync (not only on field saves).
  const updateQueuesRef = useRef(new Map<string, Promise<void>>())
  const latestUpdateSeqRef = useRef(new Map<string, number>())
  const [pendingUpdateCount, setPendingUpdateCount] = useState(0)
  // Last server-confirmed row per defendant across update/send/sync. Failed
  // optimistic saves restore this so delivery fields from send/status sync are
  // not dropped.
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
          data.sendAppealVerdictToService.forEach(
            rememberConfirmedAppealVerdict,
          )

          return data.sendAppealVerdictToService
        }

        return undefined
      } catch {
        toast.error('Upp kom villa við að senda dóm Landsréttar í birtingu')
        return undefined
      }
    },
    [
      isSendingAppealVerdictToService,
      rememberConfirmedAppealVerdict,
      sendAppealVerdictToServiceMutation,
    ],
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

  // The acquittal record moves the case between case tables, so active case
  // table membership queries - the breadcrumbs - must be refetched.
  const [updateAppealVerdictAcquittalMutation] =
    useUpdateAppealVerdictAcquittalMutation({
      refetchQueries: ['CaseTableMembership'],
    })

  const updateAppealVerdictAcquittal = useCallback(
    async (input: UpdateAppealVerdictAcquittalInput) => {
      try {
        const { data } = await updateAppealVerdictAcquittalMutation({
          variables: { input },
        })

        return data?.updateAppealVerdictAcquittal ?? undefined
      } catch {
        toast.error('Upp kom villa við að uppfæra dóm Landsréttar')
        return undefined
      }
    },
    [updateAppealVerdictAcquittalMutation],
  )

  const setAndSendAppealVerdictAcquittalToServer = useCallback(
    async (
      input: UpdateAppealVerdictAcquittalInput,
      setWorkingCase: Dispatch<SetStateAction<WorkingCase>>,
    ) => {
      const appealVerdict = await updateAppealVerdictAcquittal(input)

      if (appealVerdict) {
        setDefendantAppealVerdict(appealVerdict, setWorkingCase)
      }

      return Boolean(appealVerdict)
    },
    [updateAppealVerdictAcquittal],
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
    updateAppealVerdictAcquittal,
    setAndSendAppealVerdictAcquittalToServer,
    sendAppealVerdictToService,
    syncAppealVerdictServiceStatuses,
    confirmAppealVerdictServiceDecision,
    clearAppealVerdictServiceDecisionConfirmation,
    seedConfirmedAppealVerdict,
    getConfirmedAppealVerdict,
    isUpdatingAppealVerdict: pendingUpdateCount > 0,
    isSendingAppealVerdictToService,
    isSyncingAppealVerdictServiceStatuses,
    isConfirmingAppealVerdictServiceDecision,
    isClearingAppealVerdictServiceDecisionConfirmation,
  }
}

export default useAppealVerdict
