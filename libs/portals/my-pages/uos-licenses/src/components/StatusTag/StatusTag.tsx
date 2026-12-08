import { UosLicenseStatus } from '@island.is/api/schema'
import { Tag } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'

import { getStatusTag } from '../../lib/status'

export const StatusTag = ({ status }: { status: UosLicenseStatus }) => {
  const { formatMessage } = useLocale()
  const { label, variant } = getStatusTag(status, formatMessage)
  return (
    <Tag variant={variant} outlined disabled>
      {label}
    </Tag>
  )
}
