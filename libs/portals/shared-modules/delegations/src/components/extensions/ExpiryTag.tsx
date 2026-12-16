import { Box, Icon, Tag, Tooltip } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'

import { m } from '../../lib/messages'
import { getGroupExpiry, getScopeExpiry } from '../../lib/expiry'
import * as styles from './ExpiryTag.css'

const ExpiringTag = ({ children }: { children: string }) => (
  <Box component="span" display="inlineBlock" className={styles.expiringTag}>
    <Tag variant="yellow" disabled>
      {children}
    </Tag>
  </Box>
)

/** A warning icon next to a permission's end date, explained in a tooltip. */
export const ScopeExpiryIndicator = ({
  validTo,
}: {
  validTo?: string | Date | null
}) => {
  const { formatMessage } = useLocale()
  const expiry = getScopeExpiry(validTo)
  if (expiry === 'valid') {
    return null
  }
  const text = formatMessage(
    expiry === 'expired' ? m.expired : m.scopeExpiringTooltip,
  )
  return (
    <Tooltip text={text} placement="top">
      <button type="button" className={styles.indicator} aria-label={text}>
        <Icon
          icon="warning"
          type="filled"
          size="medium"
          color={expiry === 'expired' ? 'red400' : 'yellow600'}
        />
      </button>
    </Tooltip>
  )
}

const groupTags = {
  expiring: m.delegationExpiringTag,
  partlyExpiring: m.delegationPartlyExpiringTag,
  partlyExpired: m.delegationPartlyExpiredTag,
} as const

export const GroupExpiryTag = ({
  scopes,
}: {
  scopes: Array<{ validTo?: string | Date | null }>
}) => {
  const { formatMessage } = useLocale()
  const expiry = getGroupExpiry(scopes)
  if (expiry === 'expired') {
    return (
      <Tag variant="red" outlined disabled>
        {formatMessage(m.expired)}
      </Tag>
    )
  }
  if (!(expiry in groupTags)) {
    return null
  }
  return (
    <ExpiringTag>
      {formatMessage(groupTags[expiry as keyof typeof groupTags])}
    </ExpiringTag>
  )
}
