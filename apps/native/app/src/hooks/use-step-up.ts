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

/** How long past the deadline a check that's still out is waited for. */
const LATE_ANSWER_WAIT = 30 * 1000

/** A 4xx is final: the authentication can't be accepted for this action. */
const isRefused = (error: unknown) => {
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
    let giveUp: ReturnType<typeof setTimeout> | undefined
    let isChecking = false
    let isStopped = false
    let isAskedAgain = false

    // A check can go unanswered, e.g. on Android, where requests have no
    // timeout. A little after the deadline it's asked once more: the action
    // may have been done with its answer lost, which only a check can tell.
    // That check can't do it again, as an authentication is given only once.
    const unanswered = () =>
      new Promise<'unanswered'>((resolve) => {
        giveUp = setTimeout(
          () => resolve('unanswered'),
          Math.max(deadline - Date.now(), 0) + LATE_ANSWER_WAIT,
        )
      })

    const poll = async () => {
      if (isStopped || isChecking) {
        return
      }
      clearTimeout(timer)
      isChecking = true
      let status: StepUpStatus | 'refused' | 'unanswered' = 'pending'
      try {
        status = await Promise.race([checkRef.current(), unanswered()])
      } catch (error) {
        if (isRefused(error)) {
          status = 'refused'
        }
      } finally {
        clearTimeout(giveUp)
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
      if (status === 'unanswered' && !isAskedAgain) {
        isAskedAgain = true
        poll()
        return
      }
      if (status === 'pending' && Date.now() < deadline) {
        timer = setTimeout(poll, interval * 1000)
        return
      }
      isStopped = true
      setState({
        name: 'ended',
        failure:
          status === 'pending' || status === 'unanswered' ? 'expired' : status,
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
      clearTimeout(giveUp)
      subscription.remove()
    }
  }, [interval, expiresIn])

  return state
}
