import { FC, useEffect } from 'react'
import { useFormContext } from 'react-hook-form'
import type { FieldBaseProps } from '@island.is/application/types'
import { RenewalType } from '../../lib/constants'
import { shouldClearHealthCertificate } from '../../lib/health'

// Renders nothing: clears an empty upload when switching to "without"
// (see shouldClearHealthCertificate).
export const ClearUnneededHealthCertificate: FC<FieldBaseProps> = () => {
  const { watch, getValues, setValue, clearErrors } = useFormContext()
  const renewalType = watch('renewalType')

  useEffect(() => {
    // On "without", this screen hides its upload.
    if (renewalType !== RenewalType.WITHOUT_HEALTH_CERTIFICATE) return
    if (shouldClearHealthCertificate(getValues(), false)) {
      setValue('healthCertificate', undefined)
      clearErrors('healthCertificate')
    }
  }, [renewalType, getValues, setValue, clearErrors])

  return null
}
