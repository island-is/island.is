import { FC, useEffect } from 'react'
import { useFormContext } from 'react-hook-form'
import type { FieldBaseProps } from '@island.is/application/types'
import { RenewalType } from '../../lib/constants'
import { shouldClearHealthCertificate } from '../../lib/health'

// Renders nothing: clears the hidden upload when switching to "without"
// (see shouldClearHealthCertificate).
export const ClearUnneededHealthCertificate: FC<FieldBaseProps> = ({
  application,
}) => {
  const { watch, getValues, setValue, clearErrors } = useFormContext()
  const renewalType = watch('renewalType')

  useEffect(() => {
    if (renewalType !== RenewalType.WITHOUT_HEALTH_CERTIFICATE) return
    if (shouldClearHealthCertificate(getValues(), application.externalData)) {
      setValue('healthCertificate', undefined)
      clearErrors('healthCertificate')
    }
  }, [renewalType, application.externalData, getValues, setValue, clearErrors])

  return null
}
