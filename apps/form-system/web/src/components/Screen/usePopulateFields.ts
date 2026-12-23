import { useMutation } from '@apollo/client'
import {
  FormSystemField,
  FormSystemNotificationResponse,
} from '@island.is/api/schema'
import {
  ApplicationStatus,
  FieldTypesEnum,
  getHiddenMultisetFieldIds,
  hasCurrencyValue,
  hasEmailValue,
  hasPhoneNumberValue,
  hasNumberValue,
  hasNationalIdValue,
  hasRealEstateValue,
  hasVehicleValue,
  isDependencyController,
  isRealEstateField,
  isVehicleField,
  NotificationCommands,
  supportsMultisetPopulation,
  supportsPopulation,
  usesTransientPopulationOptions,
} from '@island.is/form-system/shared'
import {
  NOTIFY_EXTERNAL_SERVICE,
  removeTypename,
} from '@island.is/form-system/graphql'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useApplicationContext } from '../../context/ApplicationProvider'
import { toScreenInput } from '../../utils/toScreenInput'

type Status = 'loading' | 'done' | 'failed'

function getRefreshableValueCheck(field: FormSystemField) {
  if (field.fieldType === FieldTypesEnum.EMAIL) return hasEmailValue
  if (field.fieldType === FieldTypesEnum.PHONE_NUMBER)
    return hasPhoneNumberValue
  if (field.fieldType === FieldTypesEnum.NUMBERBOX) return hasNumberValue
  if (field.fieldType === FieldTypesEnum.ISK_NUMBERBOX) return hasCurrencyValue
  if (field.fieldType === FieldTypesEnum.NATIONAL_ID) return hasNationalIdValue
  if (isRealEstateField(field) && !usesTransientPopulationOptions(field)) {
    return hasRealEstateValue
  }
  if (isVehicleField(field) && !usesTransientPopulationOptions(field)) {
    return hasVehicleValue
  }
}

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
  const connectedAnswers = useRef(new Map<string, string>())
  const requestGenerations = useRef(new Map<string, number>())
  const previousScreenId = useRef(screenId)
  const [status, setStatus] = useState<Record<string, Status>>({})

  const shouldPopulate = useCallback(
    (field: FormSystemField) => {
      const hasValue = getRefreshableValueCheck(field)
      return Boolean(
        screenId &&
          !submitted &&
          application.status === ApplicationStatus.DRAFT &&
          application.submissionServiceUrl?.trim() &&
          application.submissionServiceUrl !== 'zendesk' &&
          (!(isMulti && field.isPartOfMultiset) ||
            supportsMultisetPopulation(field)) &&
          field.fieldSettings?.shouldPopulate &&
          supportsPopulation(field) &&
          (usesTransientPopulationOptions(field)
            ? !state.populatedOptions?.[field.id]
            : hasValue
            ? !field.values?.some((value) => hasValue(value?.json))
            : !field.values?.some((value) => value?.displayMetadata)),
      )
    },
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
    async (field: FormSystemField) => {
      const fieldId = field.id
      if (
        !screenId ||
        !currentScreen?.data ||
        attempts.current.get(fieldId) === 'loading'
      )
        return
      const transientOptions = usesTransientPopulationOptions(field)
      const optionsOnly = isMulti && field.isPartOfMultiset
      const requestGeneration = requestGenerations.current.get(fieldId) ?? 0
      const isCurrentRequest = () =>
        (requestGenerations.current.get(fieldId) ?? 0) === requestGeneration

      const updateStatus = (next: Status) => {
        if (!isCurrentRequest()) return
        attempts.current.set(fieldId, next)
        setStatus((previous) => ({ ...previous, [fieldId]: next }))
      }
      updateStatus('loading')
      dispatch({
        type: 'SET_FIELD_LOADING',
        payload: { id: fieldId, loading: true },
      })
      try {
        const controllers = fields.filter((candidate) =>
          application.dependencies?.some(
            (dependency) =>
              dependency?.childProps?.includes(fieldId) &&
              isDependencyController(candidate, dependency.parentProp),
          ),
        )
        const { data } = await notify({
          variables: {
            input: {
              command: NotificationCommands.POPULATE,
              ...(controllers.length && {
                screenDto: toScreenInput(
                  removeTypename({
                    ...currentScreen.data,
                    fields: controllers,
                  }),
                  true,
                ),
              }),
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
        if (!isCurrentRequest()) return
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
            ...(!optionsOnly && {
              values: removeTypename(updatedField.values ?? []),
            }),
            ...(transientOptions && {
              options: removeTypename(response.populationOptions),
            }),
          },
        })
        updateStatus('done')
      } catch {
        updateStatus('failed')
      } finally {
        if (isCurrentRequest()) {
          dispatch({
            type: 'SET_FIELD_LOADING',
            payload: { id: fieldId, loading: false },
          })
        }
      }
    },
    [
      screenId,
      currentScreen,
      fields,
      application.dependencies,
      isMulti,
      dispatch,
      notify,
      id,
      organizationNationalId,
      slug,
      isTest,
    ],
  )

  useEffect(() => {
    const inputFields = new Map(
      state.sections.flatMap((section) =>
        (section.screens ?? []).flatMap((screen) => {
          if (!screen) return []
          return (screen.fields ?? []).flatMap((field) =>
            field
              ? [
                  [
                    field.id,
                    {
                      field,
                      screen,
                      visible:
                        !section.isHidden &&
                        !screen.isHidden &&
                        !field.isHidden,
                    },
                  ] as const,
                ]
              : [],
          )
        }),
      ),
    )
    const allFields = new Map(
      [
        ...[...inputFields.values()].map(({ field }) => field),
        ...fields,
      ].flatMap((field) => (field ? [[field.id, field] as const] : [])),
    )
    for (const field of allFields.values()) {
      if (
        !field.fieldSettings?.shouldPopulate ||
        !usesTransientPopulationOptions(field)
      ) {
        continue
      }
      const answers = JSON.stringify(
        (field.fieldSettings.inputFieldIds ?? []).map((id) => {
          const input = inputFields.get(id)
          const visible = input?.visible ?? false
          const values =
            visible && input
              ? (input.field.values ?? [])
                  .filter(
                    (_, index) =>
                      !input.screen.isMulti ||
                      !getHiddenMultisetFieldIds(
                        input.screen,
                        application.dependencies,
                        index,
                      ).has(id),
                  )
                  .map((value) => value?.json)
              : []
          return [id, visible, values]
        }),
        (_key, value) => (value == null ? undefined : value),
      )
      const previous = connectedAnswers.current.get(field.id)
      connectedAnswers.current.set(field.id, answers)
      if (previous !== undefined && previous !== answers) {
        requestGenerations.current.set(
          field.id,
          (requestGenerations.current.get(field.id) ?? 0) + 1,
        )
        attempts.current.delete(field.id)
        setStatus((previous) => {
          const next = { ...previous }
          delete next[field.id]
          return next
        })
        dispatch({
          type: 'INVALIDATE_POPULATED_OPTIONS',
          payload: { id: field.id },
        })
      }
    }
  }, [state.sections, fields, dispatch, application.dependencies])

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
      const hasValue = getRefreshableValueCheck(field)
      if (hasValue) {
        if (newVisit && attempts.current.get(field.id) === 'done') {
          attempts.current.delete(field.id)
        }
        // A saved answer satisfies population for this visit, even if edited.
        if (field.values?.some((value) => hasValue(value?.json))) {
          if (!attempts.current.has(field.id)) {
            attempts.current.set(field.id, 'done')
          }
          continue
        }
      }
      if (shouldPopulate(field) && !attempts.current.has(field.id)) {
        void populate(field)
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
