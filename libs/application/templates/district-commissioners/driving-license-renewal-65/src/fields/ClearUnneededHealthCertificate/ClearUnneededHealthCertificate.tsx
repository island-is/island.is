import { FC, useEffect } from 'react'
import { useFormContext } from 'react-hook-form'
import type { FieldBaseProps } from '@island.is/application/types'
import { RenewalType } from '../../lib/constants'
import { shouldClearHealthCertificate } from '../../lib/health'

// Renders nothing. On the renewal type screen, switching to "without" hides
// the certificate upload. This drops what the upload held when it is no
// longer wanted (see shouldClearHealthCertificate):
// - an empty list, left by Continue without a file on "with": the schema
//   rejects it, and the hidden upload cannot show the error, so Continue
//   would do nothing;
// - a file uploaded on "with" that nothing asks for any more, so it is not
//   submitted.
// A file the health declaration asks for is kept.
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
