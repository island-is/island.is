import { useMutation } from '@apollo/client'
import {
  FormSystemField,
  FormSystemNotificationResponse,
} from '@island.is/api/schema'
import {
  ApplicationStatus,
  NotificationCommands,
  supportsPopulation,
} from '@island.is/form-system/shared'
import {
  NOTIFY_EXTERNAL_SERVICE,
  removeTypename,
} from '@island.is/form-system/graphql'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useApplicationContext } from '../../context/ApplicationProvider'

type Status = 'loading' | 'done' | 'failed'

export function usePopulateFields(fields: FormSystemField[]) {
  const { state, dispatch } = useApplicationContext()
  const { application, currentScreen, submitted } = state
  const screenId = currentScreen?.data?.id
  const isMulti = currentScreen?.data?.isMulti
  const [notify] = useMutation<{
    notifyFormSystemExternalSystem: FormSystemNotificationResponse
  }>(NOTIFY_EXTERNAL_SERVICE, {
    fetchPolicy: 'no-cache',
  })
  const attempts = useRef(new Map<string, Status>())
  const previousScreenId = useRef(screenId)
  const [status, setStatus] = useState<Record<string, Status>>({})

  const shouldPopulate = useCallback(
    (field: FormSystemField) =>
      Boolean(
        screenId &&
          !submitted &&
          application.status === ApplicationStatus.DRAFT &&
          application.submissionServiceUrl?.trim() &&
          application.submissionServiceUrl !== 'zendesk' &&
          !(isMulti && field.isPartOfMultiset) &&
          field.fieldSettings?.shouldPopulate &&
          supportsPopulation(field) &&
          !field.values?.some((value) => value?.displayMetadata),
      ),
    [
      screenId,
      submitted,
      application.status,
      application.submissionServiceUrl,
      isMulti,
    ],
  )

  const { id, organizationNationalId, slug, isTest } = application
  const populate = useCallback(
    async (fieldId: string) => {
      if (!screenId || attempts.current.get(fieldId) === 'loading') return

      const updateStatus = (next: Status) => {
        attempts.current.set(fieldId, next)
        setStatus((previous) => ({ ...previous, [fieldId]: next }))
      }
      updateStatus('loading')
      dispatch({
        type: 'SET_FIELD_LOADING',
        payload: { id: fieldId, loading: true },
      })
      try {
        const { data } = await notify({
          variables: {
            input: {
              command: NotificationCommands.POPULATE,
              fieldId,
              applicationId: id,
              nationalId: '',
              actorNationalId: '',
              organizationNationalId: organizationNationalId ?? '',
              slug,
              isTest,
            },
          },
        })
        const response = data?.notifyFormSystemExternalSystem
        const updatedField = response?.screen?.fields?.find(
          (field) => field?.id === fieldId,
        )
        if (
          !response?.operationSuccessful ||
          response.screen?.id !== screenId ||
          !updatedField
        ) {
          updateStatus('failed')
          return
        }

        dispatch({
          type: 'APPLY_POPULATED_VALUES',
          payload: {
            id: fieldId,
            screenId,
            values: removeTypename(updatedField.values ?? []),
          },
        })
        updateStatus('done')
      } catch {
        updateStatus('failed')
      } finally {
        dispatch({
          type: 'SET_FIELD_LOADING',
          payload: { id: fieldId, loading: false },
        })
      }
    },
    [screenId, dispatch, notify, id, organizationNationalId, slug, isTest],
  )

  useEffect(() => {
    if (previousScreenId.current !== screenId) {
      previousScreenId.current = screenId
      // Retry on a new screen visit, not on rerenders of a failed request.
      for (const [fieldId, attempt] of attempts.current) {
        if (attempt === 'failed') attempts.current.delete(fieldId)
      }
    }

    for (const field of fields) {
      if (shouldPopulate(field) && !attempts.current.has(field.id)) {
        void populate(field.id)
      }
    }
  }, [fields, populate, screenId, shouldPopulate])

  return {
    statusFor: (field: FormSystemField) =>
      shouldPopulate(field) ? status[field.id] ?? 'loading' : 'done',
  }
}
