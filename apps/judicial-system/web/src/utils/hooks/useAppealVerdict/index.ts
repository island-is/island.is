import type { Dispatch, SetStateAction } from 'react'
import { useCallback } from 'react'

import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import type {
  AppealVerdict,
  UpdateAppealVerdictAcquittalInput,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { toast } from '@island.is/judicial-system-web/src/utils/toast'

import { useUpdateAppealVerdictAcquittalMutation } from './updateAppealVerdictAcquittal.generated'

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

  return {
    updateAppealVerdictAcquittal,
    setAndSendAppealVerdictAcquittalToServer,
  }
}

export default useAppealVerdict
