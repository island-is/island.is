import { useCallback, useState } from 'react'

/**
 * Tracks fields that are doing work the shell cannot see, such as a file
 * upload, so the shell can hold back navigation until they finish.
 */
export const useBusyFields = () => {
  const [busyFieldIds, setBusyFieldIds] = useState<ReadonlySet<string>>(
    new Set(),
  )

  const setFieldBusy = useCallback((fieldId: string, busy: boolean) => {
    setBusyFieldIds((previous) => {
      if (previous.has(fieldId) === busy) return previous
      const next = new Set(previous)
      if (busy) {
        next.add(fieldId)
      } else {
        next.delete(fieldId)
      }
      return next
    })
  }, [])

  return { hasBusyField: busyFieldIds.size > 0, setFieldBusy }
}
