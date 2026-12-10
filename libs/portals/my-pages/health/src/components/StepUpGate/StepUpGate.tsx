import { useApolloClient, type ApolloError } from '@apollo/client'
import { useEffect, useState, type ReactNode } from 'react'

import { AlertMessage, Box, Button } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  m as coreMessages,
  StepUpAuthentication,
  type StepUpStart,
  type StepUpStatus,
} from '@island.is/portals/core'
import { findProblemInApolloError } from '@island.is/shared/problem'

import { messages } from '../../lib/messages'
import {
  useCheckStepUpMutation,
  useGetStepUpSessionQuery,
  useStartStepUpMutation,
} from './StepUpGate.generated'

type Started = StepUpStart & { authReqId: string }

// Checks again this soon when the server still reports an unlock, e.g. when the client clock runs ahead.
const RECHECK_MS = 30_000

const stepUpMessages = {
  denied: messages.stepUpGateDenied,
  timedOut: messages.stepUpGateTimedOut,
  expired: messages.stepUpGateTimedOut,
  refused: messages.stepUpGateRefused,
}

/** A session opened with a passkey confirms with electronic ID before health data is shown. */
export const StepUpGate = ({ children }: { children: ReactNode }) => {
  useNamespaces('sp.health')
  const { formatMessage } = useLocale()
  const client = useApolloClient()
  const { data, loading, refetch } = useGetStepUpSessionQuery({
    fetchPolicy: 'network-only',
  })
  const [startStepUp, { loading: starting }] = useStartStepUpMutation()
  const [checkStepUp] = useCheckStepUpMutation()
  const [started, setStarted] = useState<Started>()
  const [unavailable, setUnavailable] = useState(false)
  const [recheck, setRecheck] = useState(0)

  const session = data?.stepUpSession
  const expiresAt = session?.expiresAt
    ? new Date(session.expiresAt).getTime()
    : undefined

  // Locks again when the unlock runs out.
  useEffect(() => {
    if (!expiresAt) {
      return
    }
    const timer = setTimeout(async () => {
      const result = await refetch().catch(() => undefined)
      if (result?.data?.stepUpSession?.unlocked) {
        setRecheck((count) => count + 1)
      }
    }, Math.max(expiresAt - Date.now(), recheck ? RECHECK_MS : 0))
    return () => clearTimeout(timer)
  }, [expiresAt, recheck, refetch])

  if (loading && !data) {
    return null
  }

  // The API decides either way; without an answer the screen shows its own errors.
  if (!session || !session.required || session.unlocked) {
    return <>{children}</>
  }

  const start = async () => {
    setUnavailable(false)
    try {
      const response = await startStepUp()
      const result = response.data?.stepUpStart
      setStarted(result ? { ...result } : undefined)
    } catch {
      setStarted(undefined)
      setUnavailable(true)
    }
  }

  const check = async (): Promise<StepUpStatus> => {
    if (!started) {
      return 'pending'
    }
    try {
      const response = await checkStepUp({
        variables: { authReqId: started.authReqId },
      })
      return response.data?.stepUpCheck ?? 'pending'
    } catch (error) {
      const status = findProblemInApolloError(error as ApolloError)?.status
      if (status && status >= 400 && status < 500) {
        throw 'refused'
      }
      throw error
    }
  }

  if (started) {
    return (
      <Box paddingY={4} display="flex" justifyContent="center">
        <Box style={{ maxWidth: 520 }} width="full">
          <StepUpAuthentication
            key={started.authReqId}
            stepUp={started}
            check={check}
            onConfirmed={() => {
              setStarted(undefined)
              // Also refetches health queries outside the gate, like the navigation's.
              client.refetchQueries({ include: 'active' })
            }}
            onRetry={start}
            retrying={starting}
            context={formatMessage(messages.stepUpGateMessage)}
            messages={stepUpMessages}
          />
        </Box>
      </Box>
    )
  }

  return (
    <Box display="flex" flexDirection="column" rowGap={3} paddingY={4}>
      <AlertMessage
        type={unavailable ? 'error' : 'info'}
        title={formatMessage(messages.stepUpGateTitle)}
        message={formatMessage(
          unavailable
            ? coreMessages.stepUpUnavailable
            : messages.stepUpGateMessage,
        )}
      />
      <Box>
        <Button onClick={start} loading={starting} size="small">
          {formatMessage(messages.stepUpGateConfirm)}
        </Button>
      </Box>
    </Box>
  )
}
