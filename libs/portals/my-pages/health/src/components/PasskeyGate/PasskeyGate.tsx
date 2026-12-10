import type { ReactNode } from 'react'

import { Box } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import { Features, useFeatureFlag } from '@island.is/react/feature-flags'
import { Problem } from '@island.is/react-spa/shared'
import { useUserInfo } from '@island.is/react-spa/bff'

import { messages } from '../../lib/messages'

/**
 * A session logged in with a passkey sees no health data, only how to get it.
 * The API refuses the data either way (PasskeyRestricted in @island.is/auth/step-up).
 */
export const PasskeyGate = ({ children }: { children: ReactNode }) => {
  useNamespaces('sp.health')
  const { formatMessage } = useLocale()
  const userInfo = useUserInfo()
  const isPasskey =
    (userInfo?.profile as { acr?: string } | undefined)?.acr ===
    'islandis-passkey'
  const { value: restricted, loading } = useFeatureFlag(
    Features.isHealthPasskeyRestricted,
    true,
  )

  if (!isPasskey) {
    return children
  }
  if (loading) {
    return null
  }
  if (!restricted) {
    return children
  }

  return (
    <Box paddingY={4}>
      <Problem
        type="no_data"
        noBorder={false}
        title={formatMessage(messages.passkeyGateTitle)}
        message={formatMessage(messages.passkeyGateMessage)}
      />
    </Box>
  )
}
