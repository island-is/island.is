import type { ReactNode } from 'react'

import { Box } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import { Problem } from '@island.is/react-spa/shared'

import { messages } from '../../lib/messages'
import { useGetHealthPasskeyRestrictedQuery } from './PasskeyGate.generated'

/** A session opened with a passkey sees no health data, only how to get it. */
export const PasskeyGate = ({ children }: { children: ReactNode }) => {
  useNamespaces('sp.health')
  const { formatMessage } = useLocale()
  const { data, loading } = useGetHealthPasskeyRestrictedQuery({
    fetchPolicy: 'network-only',
  })

  if (loading && !data) {
    return null
  }

  // The API refuses the data either way; this only explains why.
  if (!data?.healthPasskeyRestricted) {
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
