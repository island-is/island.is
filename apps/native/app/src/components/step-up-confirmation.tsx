import React, { useEffect, useRef } from 'react'
import { useIntl } from 'react-intl'
import { BackHandler } from 'react-native'

import { ElectronicIdConfirmation } from '@/components/device-bound-auth/electronic-id-confirmation'
import {
  StepUpFailure,
  StepUpStart,
  StepUpStatus,
  useStepUp,
} from '@/hooks/use-step-up'

const FAILURES: Record<StepUpFailure, { title: string; message: string }> = {
  denied: { title: 'stepUp.deniedTitle', message: 'stepUp.denied' },
  expired: { title: 'stepUp.expiredTitle', message: 'stepUp.expired' },
  refused: { title: 'stepUp.refusedTitle', message: 'stepUp.refused' },
  failed: { title: 'stepUp.failedTitle', message: 'stepUp.failed' },
}

interface StepUpConfirmationProps {
  stepUp: StepUpStart
  /** What is being confirmed, e.g. "Lyfjaheimild: Jón Jónsson". */
  context: string
  /**
   * Asks the action's check mutation whether the person has approved. The
   * check that finds they have does the action.
   */
  check(): Promise<StepUpStatus>
  onConfirmed(): void
  /** Starts over with the action's mutation, which sends a new step-up. */
  onRetry(): void
  isRetrying?: boolean
  /** Cancel, back, or giving up after a failure. Nothing more is checked. */
  onCancel(): void
  /** For a `failed` check: the action's own error, e.g. that saving failed. */
  failedMessage?: string
}

/**
 * An action that needs a fresh electronic ID: shows the code while the person
 * approves on their phone, and why it failed if it does. Give it a new `key`
 * for each step-up, so a retry starts afresh.
 *
 * Its scroll view should be the screen's root: nested in another view, a
 * sheet sizes it to the whole screen.
 */
export function StepUpConfirmation({
  stepUp,
  context,
  check,
  onConfirmed,
  onRetry,
  isRetrying,
  onCancel,
  failedMessage,
}: StepUpConfirmationProps) {
  const intl = useIntl()
  const state = useStepUp({ stepUp, check, onConfirmed })

  // Android's back cancels, as the button does, rather than leaving the
  // screen the step-up is shown on. Added once: added again on a re-render,
  // it would run before handlers added since, such as the app lock's.
  const onCancelRef = useRef(onCancel)
  onCancelRef.current = onCancel
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        onCancelRef.current()
        return true
      },
    )
    return () => subscription.remove()
  }, [])

  const failure =
    state.name === 'ended'
      ? {
          title: intl.formatMessage({ id: FAILURES[state.failure].title }),
          message:
            state.failure === 'failed' && failedMessage
              ? failedMessage
              : intl.formatMessage({ id: FAILURES[state.failure].message }),
        }
      : undefined

  return (
    <ElectronicIdConfirmation
      purpose="stepUp"
      subtitle={context}
      method={stepUp.method === 'app' ? 'app' : 'sim'}
      verificationCode={stepUp.verificationCode ?? ''}
      failure={failure}
      onRetryPress={onRetry}
      isRetrying={isRetrying}
      onCancelPress={onCancel}
    />
  )
}
