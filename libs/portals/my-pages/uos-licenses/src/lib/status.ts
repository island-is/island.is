import { UosLicenseStatus } from '@island.is/api/schema'
import { TagVariant } from '@island.is/island-ui/core'
import { FormatMessage } from '@island.is/localization'

import { messages } from './messages'

export const getStatusTag = (
  status: UosLicenseStatus,
  formatMessage: FormatMessage,
): { label: string; variant: TagVariant } => {
  switch (status) {
    case UosLicenseStatus.IN_EFFECT:
      return { label: formatMessage(messages.statusInEffect), variant: 'blue' }
    case UosLicenseStatus.EXPIRING:
      return {
        label: formatMessage(messages.statusExpiring),
        variant: 'yellow',
      }
    case UosLicenseStatus.EXPIRED:
      return { label: formatMessage(messages.statusExpired), variant: 'red' }
    case UosLicenseStatus.NOT_IN_EFFECT:
    default:
      return {
        label: formatMessage(messages.statusNotInEffect),
        variant: 'red',
      }
  }
}
