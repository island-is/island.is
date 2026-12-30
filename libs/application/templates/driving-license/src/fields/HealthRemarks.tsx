import { FC, useEffect } from 'react'
import { Box, AlertMessage } from '@island.is/island-ui/core'
import { getValueViaPath, NO } from '@island.is/application/core'
import { FieldBaseProps } from '@island.is/application/types'
import { m } from '../lib/messages'
import { useLocale } from '@island.is/localization'
import { useFormContext } from 'react-hook-form'
import { DrivingLicense } from '../lib/types'
import {
  getHealthCertificateRemarks,
  hasHealthRemarksAnswer,
} from '../lib/utils/formUtils'

const HealthRemarks: FC<React.PropsWithChildren<FieldBaseProps>> = ({
  application,
}) => {
  const { formatMessage } = useLocale()
  const rawRemarks = getValueViaPath<DrivingLicense>(
    application.externalData,
    'currentLicense.data',
  )?.remarks
  const remarks = getHealthCertificateRemarks(rawRemarks)
  const { setValue } = useFormContext()

  const hasHealthRemarksValue = hasHealthRemarksAnswer(application)

  useEffect(() => {
    setValue('hasHealthRemarks', hasHealthRemarksValue)
  }, [hasHealthRemarksValue, setValue])

  if (hasHealthRemarksValue === NO) {
    return null
  }

  return (
    <Box marginBottom={3}>
      <AlertMessage
        type="warning"
        title={formatMessage(m.healthRemarksTitle)}
        message={
          formatMessage(m.healthRemarksDescription) +
            ' ' +
            remarks.map((r) => r.description).join(', ') || ''
        }
      />
    </Box>
  )
}

export default HealthRemarks
