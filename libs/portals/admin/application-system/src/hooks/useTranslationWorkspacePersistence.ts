import { useCallback, useEffect, useState } from 'react'
import { toast } from '@island.is/island-ui/core'
import type { FormatMessage } from '@island.is/localization'
import { m } from '../lib/messages'
import {
  useBulkUpdateApplicationTranslationsMutation,
  useGoogleTranslateStringsMutation,
  usePublishApplicationTranslationsMutation,
} from '../queries/translations.generated'
import type { EditedTranslations } from '../types/translationWorkspace'
import {
  applyGoogleTranslateBatches,
  buildTranslationsToSave,
} from '../utils/translationWorkspaceEditing'
import type {
  GoogleTranslateItem,
  PersistedByKey,
} from '../utils/translationWorkspaceEditing'
import { getTranslationWriteErrorDetail } from '../utils/translationWorkspaceErrors'
import { useTranslationPublishActor } from './useTranslationPublishActor'

type UseTranslationWorkspacePersistenceArgs = {
  namespace: string
  editedValues: EditedTranslations
  persistedByKey: PersistedByKey
  hasUnsavedChanges: boolean
  translationsLoadFailed: boolean
  clearEditedValues: () => void
  clearSavedEditedValues: (
    saved: Array<{
      messageKey: string
      valueIs?: string
      valueEn?: string
    }>,
  ) => void
  refetchTranslations: () => Promise<unknown>
  formatMessage: FormatMessage
  onValueChange: (messageKey: string, value: string) => void
  onBeforeDialogOpen?: () => void
}

export const useTranslationWorkspacePersistence = ({
  namespace,
  editedValues,
  persistedByKey,
  hasUnsavedChanges,
  translationsLoadFailed,
  clearEditedValues,
  clearSavedEditedValues,
  refetchTranslations,
  formatMessage,
  onValueChange,
  onBeforeDialogOpen,
}: UseTranslationWorkspacePersistenceArgs) => {
  const [historyOpen, setHistoryOpen] = useState(false)
  const [publishConfirmVisible, setPublishConfirmVisible] = useState(false)
  const [bulkUpdate] = useBulkUpdateApplicationTranslationsMutation()
  const [publishMutation] = usePublishApplicationTranslationsMutation()
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const publishActor = useTranslationPublishActor()
  const [googleTranslate] = useGoogleTranslateStringsMutation()
  const [translatingIds, setTranslatingIds] = useState<Set<string>>(
    () => new Set(),
  )

  const translateTexts = useCallback(
    async (texts: string[]) => {
      const { data: translateData } = await googleTranslate({
        variables: { input: { texts } },
      })
      return translateData?.googleTranslateStrings?.translations
    },
    [googleTranslate],
  )

  const withTranslatingIds = useCallback(
    async (ids: string[], fn: () => Promise<void>) => {
      if (ids.length === 0) return

      setTranslatingIds((prev) => {
        const next = new Set(prev)
        ids.forEach((id) => next.add(id))
        return next
      })
      try {
        await fn()
      } finally {
        setTranslatingIds((prev) => {
          const next = new Set(prev)
          ids.forEach((id) => next.delete(id))
          return next
        })
      }
    },
    [],
  )

  const handleGoogleTranslateAll = useCallback(
    async (items: GoogleTranslateItem[]) => {
      await withTranslatingIds(
        items.map((item) => item.id),
        async () => {
          try {
            const result = await applyGoogleTranslateBatches(
              items,
              ({ texts }) => translateTexts(texts),
              onValueChange,
            )
            if (result.failedBatches > 0 || result.skippedOversized > 0) {
              toast.error(formatMessage(m.translationGoogleTranslateFailed))
            }
          } catch (err) {
            console.error('Google Translate failed', err)
            toast.error(formatMessage(m.translationGoogleTranslateFailed))
          }
        },
      )
    },
    [withTranslatingIds, translateTexts, onValueChange, formatMessage],
  )

  const handleGoogleTranslate = useCallback(
    (descriptorId: string, sourceText: string) =>
      handleGoogleTranslateAll([{ id: descriptorId, sourceText }]),
    [handleGoogleTranslateAll],
  )

  const handleSaveAll = useCallback(async (): Promise<boolean> => {
    const translationsToSave = buildTranslationsToSave(
      editedValues,
      persistedByKey,
      namespace,
    )

    if (translationsToSave.length === 0) return true

    if (translationsLoadFailed) {
      toast.error(
        formatMessage(m.translationSaveFailed, {
          detail: formatMessage(m.translationSaveBlockedLoadFailed),
        }),
      )
      return false
    }

    setSaving(true)
    try {
      const { data: mutationData } = await bulkUpdate({
        variables: { input: { translations: translationsToSave } },
      })

      if (
        mutationData?.bulkUpdateApplicationTranslations &&
        mutationData.bulkUpdateApplicationTranslations.length > 0
      ) {
        await refetchTranslations().catch((err) =>
          console.error('refetch after save failed', err),
        )
        clearSavedEditedValues(translationsToSave)
        toast.success(formatMessage(m.translationSave))
        return true
      }

      toast.error(
        formatMessage(m.translationSaveFailed, {
          detail: formatMessage(m.translationSaveNoData),
        }),
      )
      return false
    } catch (err) {
      const detail = getTranslationWriteErrorDetail(err, formatMessage)
      console.error('bulkUpdateApplicationTranslations failed', err)
      toast.error(formatMessage(m.translationSaveFailed, { detail }))
      return false
    } finally {
      setSaving(false)
    }
  }, [
    editedValues,
    persistedByKey,
    namespace,
    translationsLoadFailed,
    formatMessage,
    bulkUpdate,
    refetchTranslations,
    clearSavedEditedValues,
  ])

  useEffect(() => {
    if (!hasUnsavedChanges) {
      return
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [hasUnsavedChanges])

  const handlePublish = useCallback(async () => {
    if (!namespace) return

    if (hasUnsavedChanges) {
      const ok = await handleSaveAll()
      if (!ok) return
    }

    onBeforeDialogOpen?.()
    setPublishConfirmVisible(true)
  }, [namespace, hasUnsavedChanges, handleSaveAll, onBeforeDialogOpen])

  const handlePublishConfirm = useCallback(async () => {
    if (hasUnsavedChanges) {
      const ok = await handleSaveAll()
      if (!ok) return
    }

    setPublishConfirmVisible(false)

    setPublishing(true)
    try {
      await publishMutation({
        variables: { input: { namespace, ...publishActor } },
      })
      await refetchTranslations()
      toast.success(formatMessage(m.translationPublishSuccess))
    } catch (err) {
      const detail = getTranslationWriteErrorDetail(err, formatMessage)
      console.error('publishApplicationTranslations failed', err)
      toast.error(formatMessage(m.translationPublishFailed, { detail }))
    } finally {
      setPublishing(false)
    }
  }, [
    hasUnsavedChanges,
    handleSaveAll,
    namespace,
    publishActor,
    publishMutation,
    refetchTranslations,
    formatMessage,
  ])

  const handleOpenHistory = useCallback(() => {
    onBeforeDialogOpen?.()
    setHistoryOpen(true)
  }, [onBeforeDialogOpen])

  const handleCloseHistory = useCallback(() => {
    setHistoryOpen(false)
  }, [])

  const handleClosePublishConfirm = useCallback(() => {
    setPublishConfirmVisible(false)
  }, [])

  const handleRollbackComplete = useCallback(async () => {
    setHistoryOpen(false)
    await refetchTranslations()
    clearEditedValues()
  }, [refetchTranslations, clearEditedValues])

  return {
    saving,
    publishing,
    translatingIds,
    historyOpen,
    publishConfirmVisible,
    handleSaveAll,
    handleGoogleTranslate,
    handleGoogleTranslateAll,
    handlePublish,
    handlePublishConfirm,
    handleOpenHistory,
    handleCloseHistory,
    handleClosePublishConfirm,
    handleRollbackComplete,
  }
}
