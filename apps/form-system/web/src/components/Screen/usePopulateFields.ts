import { useMutation } from '@apollo/client'
import {
  FormSystemField,
  FormSystemNotificationResponse,
} from '@island.is/api/schema'
import {
  ApplicationStatus,
  FieldTypesEnum,
  hasNationalIdValue,
  hasRealEstateValue,
  isRealEstateField,
  NotificationCommands,
  supportsPopulation,
  usesTransientPopulationOptions,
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
  const filledNationalIdFields = useRef(new Set<string>())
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
          (usesTransientPopulationOptions(field)
            ? !state.populatedOptions?.[field.id]
            : field.fieldType === FieldTypesEnum.NATIONAL_ID
            ? !field.values?.some((value) => hasNationalIdValue(value?.json))
            : isRealEstateField(field)
            ? !field.values?.some((value) => hasRealEstateValue(value?.json))
            : !field.values?.some((value) => value?.displayMetadata)),
      ),
    [
      screenId,
      submitted,
      application.status,
      application.submissionServiceUrl,
      isMulti,
      state.populatedOptions,
    ],
  )

  const { id, organizationNationalId, slug, isTest } = application
  const populate = useCallback(
    async (fieldId: string, transientOptions: boolean) => {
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
          !updatedField ||
          (transientOptions && !response.populationOptions)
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
            ...(transientOptions && {
              options: removeTypename(response.populationOptions),
            }),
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
    const newVisit = previousScreenId.current !== screenId
    if (newVisit) {
      previousScreenId.current = screenId
      // Retry on a new screen visit, not on rerenders of a failed request.
      for (const [fieldId, attempt] of attempts.current) {
        if (attempt === 'failed') attempts.current.delete(fieldId)
      }
    }

    for (const field of fields) {
      if (field.fieldType === FieldTypesEnum.NATIONAL_ID) {
        if (field.values?.some((value) => hasNationalIdValue(value?.json))) {
          filledNationalIdFields.current.add(field.id)
        } else {
          const wasFilled = filledNationalIdFields.current.delete(field.id)
          if (
            (newVisit || wasFilled) &&
            attempts.current.get(field.id) === 'done'
          ) {
            attempts.current.delete(field.id)
          }
        }
      } else if (
        isRealEstateField(field) &&
        !usesTransientPopulationOptions(field)
      ) {
        if (newVisit && attempts.current.get(field.id) === 'done') {
          attempts.current.delete(field.id)
        }
        // Editing a property number clears the stored details until lookup.
        if (field.values?.some((value) => hasRealEstateValue(value?.json))) {
          if (!attempts.current.has(field.id)) {
            attempts.current.set(field.id, 'done')
          }
          continue
        }
      }
      if (shouldPopulate(field) && !attempts.current.has(field.id)) {
        void populate(field.id, usesTransientPopulationOptions(field))
      }
    }
  }, [fields, populate, screenId, shouldPopulate])

  return {
    statusFor: (field: FormSystemField) =>
      shouldPopulate(field)
        ? attempts.current.get(field.id) ?? status[field.id] ?? 'loading'
        : 'done',
  }
}
