import type { Dispatch, SetStateAction } from 'react'
import { useCallback, useMemo } from 'react'

import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import type {
  CreateVerdictsInput,
  Defendant,
  UpdateVerdictInput,
  Verdict,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { toast } from '@island.is/judicial-system-web/src/utils/toast'

import { useCreateVerdictsMutation } from './createVerdicts.generated'
import { useDeliverCaseVerdictMutation } from './deliverCaseVerdict.generated'
import { useLimitedAccessAcceptVerdictMutation } from './limitedAccessAcceptVerdict.generated'
import { useUpdateVerdictMutation } from './updateVerdict.generated'
import { isVerdictServiceStatusFetchedFromPolice } from './useVerdict.logic'
import { useVerdictQuery } from './verdict.generated'

const useVerdict = (currentVerdict?: Verdict) => {
  const updateDefendantVerdictState = useCallback(
    (
      update: UpdateVerdictInput,
      setWorkingCase: Dispatch<SetStateAction<WorkingCase>>,
    ) => {
      setWorkingCase((prevWorkingCase: WorkingCase) => {
        if (!prevWorkingCase.defendants) {
          return prevWorkingCase
        }
        const { defendantId, ...verdictFields } = update
        const indexOfDefendantToUpdate = prevWorkingCase.defendants.findIndex(
          (defendant) => defendant.id === defendantId,
        )

        const newDefendants = [...prevWorkingCase.defendants]

        const currentVerdict = newDefendants[indexOfDefendantToUpdate].verdict
        newDefendants[indexOfDefendantToUpdate] = {
          ...newDefendants[indexOfDefendantToUpdate],
          verdict: { ...currentVerdict, ...verdictFields },
        } as Defendant

        return { ...prevWorkingCase, defendants: newDefendants }
      })
    },
    [],
  )

  // Verdict updates can move the case between case tables, so active
  // case table membership queries - the breadcrumbs - must be refetched.
  const [updateVerdictMutation] = useUpdateVerdictMutation({
    refetchQueries: ['CaseTableMembership'],
  })
  const [createVerdictsMutation] = useCreateVerdictsMutation()

  const createVerdicts = async (verdictsToCreate: CreateVerdictsInput) => {
    try {
      const { data } = await createVerdictsMutation({
        variables: {
          input: verdictsToCreate,
        },
      })

      return Boolean(data)
    } catch {
      toast.error('Upp kom villa við að uppfæra mál')
      return false
    }
  }

  const updateVerdict = useCallback(
    async (updateVerdict: UpdateVerdictInput) => {
      try {
        const { data } = await updateVerdictMutation({
          variables: {
            input: updateVerdict,
          },
        })

        return Boolean(data)
      } catch {
        toast.error('Upp kom villa við að uppfæra dóm')
        return false
      }
    },
    [updateVerdictMutation],
  )

  const [acceptVerdictMutation, { loading: isAcceptingVerdict }] =
    useLimitedAccessAcceptVerdictMutation()

  // A defender registers that the defendant accepts the verdict.
  const acceptVerdict = useCallback(
    async (caseId: string, defendantId: string) => {
      try {
        const { data } = await acceptVerdictMutation({
          variables: { input: { caseId, defendantId } },
        })

        return Boolean(data?.limitedAccessAcceptVerdict)
      } catch {
        toast.error('Upp kom villa við að skrá afstöðu til dóms')
        return false
      }
    },
    [acceptVerdictMutation],
  )

  const setAndSendVerdictToServer = useCallback(
    (
      update: UpdateVerdictInput,
      setWorkingCase: Dispatch<SetStateAction<WorkingCase>>,
    ) => {
      updateDefendantVerdictState(update, setWorkingCase)
      updateVerdict(update)
    },
    [updateDefendantVerdictState, updateVerdict],
  )

  const skip = !isVerdictServiceStatusFetchedFromPolice(currentVerdict)
  const {
    data,
    loading: verdictLoading,
    error,
  } = useVerdictQuery({
    skip,
    variables: {
      input: {
        caseId: currentVerdict?.caseId ?? '',
        defendantId: currentVerdict?.defendantId ?? '',
      },
    },
    fetchPolicy: 'no-cache',
    errorPolicy: 'all',
  })

  const [deliverCaseVerdictMutation] = useDeliverCaseVerdictMutation()

  const deliverCaseVerdict = useMemo(
    () => async (caseId: string) => {
      try {
        const result = await deliverCaseVerdictMutation({
          variables: { input: { caseId } },
        })
        return result.data?.deliverCaseVerdict?.queued ?? false
      } catch {
        toast.error('Upp kom villa við senda dóm í birtingu')
        return false
      }
    },
    [deliverCaseVerdictMutation],
  )

  return {
    verdict: skip || error ? currentVerdict : data?.verdict,
    verdictLoading: skip ? false : verdictLoading,
    setAndSendVerdictToServer,
    createVerdicts,
    acceptVerdict,
    isAcceptingVerdict,
    deliverCaseVerdict,
    updateDefendantVerdictState,
  }
}

export default useVerdict
