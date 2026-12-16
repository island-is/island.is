import { useMutation } from '@apollo/client'
import { FormSystemField } from '@island.is/api/schema'
import { UPDATE_FIELD } from '@island.is/form-system/graphql'
import { m } from '@island.is/form-system/ui'
import { toast } from '@island.is/island-ui/core'
import { SetStateAction, useContext, useRef, useState } from 'react'
import { useIntl } from 'react-intl'
import { ControlContext } from '../../../../context/ControlContext'

type ApplicantName = { is: string; en: string }

const getSavedName = ({ name }: FormSystemField): ApplicantName => ({
  is: name?.is ?? '',
  en: name?.en ?? '',
})

export const useApplicantNames = () => {
  const { control, controlDispatch } = useContext(ControlContext)
  const { formatMessage } = useIntl()
  const [updateField] = useMutation(UPDATE_FIELD)
  const [drafts, setDrafts] = useState<Partial<Record<string, ApplicantName>>>(
    {},
  )
  const savedNamesRef = useRef(new Map<string, ApplicantName>())
  const nameSaveQueueRef = useRef(new Map<string, Promise<void>>())

  const setName = (
    field: FormSystemField,
    nextName: SetStateAction<ApplicantName>,
  ) => {
    const savedName = savedNamesRef.current.get(field.id) ?? getSavedName(field)
    setDrafts((current) => {
      const previous = current[field.id] ?? savedName
      const next =
        typeof nextName === 'function' ? nextName(previous) : nextName
      return next === previous ? current : { ...current, [field.id]: next }
    })
  }

  const saveName = (field: FormSystemField, nextName: ApplicantName) => {
    if (control.isReadOnly) return

    const { id } = field
    setName(field, nextName)
    const queues = nameSaveQueueRef.current
    const queuedSave = (queues.get(id) ?? Promise.resolve()).then(async () => {
      const savedName = savedNamesRef.current.get(id) ?? getSavedName(field)
      if (nextName.is !== savedName.is || nextName.en !== savedName.en) {
        try {
          await updateField({
            variables: { input: { id, updateFieldDto: { name: nextName } } },
          })
        } catch {
          toast.error(formatMessage(m.saveApplicantNameError))
          return
        }

        savedNamesRef.current.set(id, nextName)
        for (const lang of ['is', 'en'] as const) {
          controlDispatch({
            type: 'CHANGE_APPLICANT_NAME',
            payload: { id, lang, newValue: nextName[lang] },
          })
        }
      }

      setDrafts((current) => {
        if (current[id] !== nextName) return current
        const next = { ...current }
        delete next[id]
        return next
      })
    })
    queues.set(id, queuedSave)
    void queuedSave.finally(() => {
      if (queues.get(id) === queuedSave) queues.delete(id)
    })
  }

  const waitForSaves = () => {
    const queues = nameSaveQueueRef.current
    if (!queues.size) return

    return (async () => {
      while (queues.size) {
        await Promise.all(queues.values())
      }
    })()
  }

  return {
    getName: (field: FormSystemField) =>
      drafts[field.id] ?? getSavedName(field),
    setName,
    saveName,
    waitForSaves,
  }
}

export type ApplicantNames = ReturnType<typeof useApplicantNames>
