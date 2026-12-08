import { ApolloError } from '@apollo/client'
import { findProblemInApolloError } from '@island.is/shared/problem'
import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

/**
 * What an action's mutation returns, as `stepUp`, when it needs a fresh
 * electronic ID first: nothing was done yet.
 */
export interface StepUpStart {
  /** Where the request went: `app` (the Auðkenni app) or `sim`. */
  method: string
  verificationCode?: string | null
  /** Seconds between checks. */
  interval: number
  /** Seconds until the request runs out. */
  expiresIn: number
}

/** An action's check, as its own check mutation answers. */
export type StepUpStatus =
  | 'pending'
  | 'confirmed'
  | 'denied'
  | 'expired'
  /** Confirmed, but the action itself didn't go through, e.g. its save. */
  | 'failed'

/** How a step-up ended without the action being done. */
export type StepUpFailure = 'denied' | 'expired' | 'refused' | 'failed'

export type StepUpState =
  | { name: 'waiting' }
  | { name: 'ended'; failure: StepUpFailure }

/** A 4xx is final: the authentication can't be accepted for this action. */
export const isRefused = (error: unknown) => {
  if (!(error instanceof ApolloError)) {
    return false
  }
  const status = findProblemInApolloError(error)?.status
  return status !== undefined && status >= 400 && status < 500
}

/**
 * Waits for a step-up: calls the action's `check` every `interval` seconds
 * until it's confirmed, refused or has run out. A check that throws a 4xx
 * ends it; any other error, e.g. no connection, is asked again next time.
 * Stops when the caller unmounts, which is how it's cancelled.
 */
export function useStepUp({
  stepUp: { interval, expiresIn },
  check,
  onConfirmed,
}: {
  stepUp: StepUpStart
  check(): Promise<StepUpStatus>
  onConfirmed(): void
}): StepUpState {
  const [state, setState] = useState<StepUpState>({ name: 'waiting' })

  // In refs, so the caller re-rendering doesn't start the polling over.
  const checkRef = useRef(check)
  const onConfirmedRef = useRef(onConfirmed)
  checkRef.current = check
  onConfirmedRef.current = onConfirmed

  useEffect(() => {
    const deadline = Date.now() + expiresIn * 1000
    let timer: ReturnType<typeof setTimeout> | undefined
    let isChecking = false
    let isStopped = false

    const poll = async () => {
      if (isStopped || isChecking) {
        return
      }
      clearTimeout(timer)
      isChecking = true
      let status: StepUpStatus | 'refused' = 'pending'
      try {
        status = await checkRef.current()
      } catch (error) {
        if (isRefused(error)) {
          status = 'refused'
        }
      } finally {
        isChecking = false
      }

      if (isStopped) {
        return
      }
      if (status === 'confirmed') {
        isStopped = true
        onConfirmedRef.current()
        return
      }
      if (status === 'pending' && Date.now() < deadline) {
        timer = setTimeout(poll, interval * 1000)
        return
      }
      isStopped = true
      setState({
        name: 'ended',
        failure: status === 'pending' ? 'expired' : status,
      })
    }

    timer = setTimeout(poll, interval * 1000)
    // Back from approving in the Auðkenni app on this phone: ask now, not at
    // the next interval. iOS runs no timers while the app is away.
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        poll()
      }
    })

    return () => {
      isStopped = true
      clearTimeout(timer)
      subscription.remove()
    }
  }, [interval, expiresIn])

  return state
}
