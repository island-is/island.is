import React, { FC, useEffect, useRef, useState } from 'react'
import { useApolloClient } from '@apollo/client'
import { coreErrorMessages, coreMessages } from '@island.is/application/core'
import { APPLICATION_APPLICATION } from '@island.is/application/graphql'
import {
  Application,
  DefaultEvents,
  FieldBaseProps,
} from '@island.is/application/types'
import {
  AlertMessage,
  Box,
  Button,
  getTextStyles,
  LoadingDots,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { Markdown } from '@island.is/shared/components'
import { useLocale } from '@island.is/localization'
import { useSubmitApplication, usePaymentStatus, useMsg } from './hooks'
import {
  getRedirectStatus,
  isComingFromRedirect,
  isTransitionInProgress,
  getSubmitErrorReasonToToast,
} from './util'
import { useSearchParams } from 'react-router-dom'
import cn from 'classnames'

const divWithSmallText = cn(getTextStyles({ variant: 'small' }))

const WAIT_FOR_OTHER_RUN_MS = 5000
const MAX_WAIT_FOR_OTHER_RUN_MS = 2 * 60 * 1000

export interface PaymentPendingProps {
  application: Application
  targetEvent: DefaultEvents
  refetch: FieldBaseProps['refetch']
  // Opt-in (default off): surface a failed submit's structured errorReason as a
  // toast. Threaded from buildPaymentState({ showSubmitErrorReason }).
  showSubmitErrorReason?: boolean
}

export const PaymentPending: FC<
  React.PropsWithChildren<PaymentPendingProps>
> = ({ application, refetch, targetEvent, showSubmitErrorReason }) => {
  const msg = useMsg(application)
  const { formatMessage, lang: locale } = useLocale()
  const client = useApolloClient()
  const { paymentStatus, stopPolling, pollingError } = usePaymentStatus(
    application.id,
  )
  // Only toast once per distinct submit error (the component can re-render with
  // the same Apollo error).
  const toastedSubmitError = useRef<unknown>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const isInvoice = getRedirectStatus() === 'invoice'

  const shouldRedirect = !isComingFromRedirect() && paymentStatus.paymentUrl

  const [submitApplication, { error: submitError, loading: submitting }] =
    useSubmitApplication({
      application,
      refetch,
      event: targetEvent,
    })
  const [gaveUpWaiting, setGaveUpWaiting] = useState(false)
  const waitingForOtherRun =
    isTransitionInProgress(submitError) && !gaveUpWaiting
  const [pollAttempt, setPollAttempt] = useState(0)
  const waitStartedAt = useRef<number | null>(null)
  const submitApplicationRef = useRef(submitApplication)
  submitApplicationRef.current = submitApplication
  const refetchRef = useRef(refetch)
  refetchRef.current = refetch

  const [submitCancelApplication, { error: submitCancelError }] =
    useSubmitApplication({
      application,
      refetch,
      event: DefaultEvents.ABORT,
    })
  const hasSubmitted = useRef(false)
  // automatically go to done state if payment has been fulfilled
  useEffect(() => {
    const removeCancelledFromURL = () => {
      setSearchParams((params) => {
        params.delete('cancelled')
        return params
      })
    }

    if (hasSubmitted.current) return
    if (getRedirectStatus() === 'cancelled') {
      stopPolling()
      submitCancelApplication().then(() => {
        removeCancelledFromURL()
      })
      hasSubmitted.current = true
    }

    if (!paymentStatus.fulfilled) {
      if (shouldRedirect) {
        window.document.location.href = paymentStatus.paymentUrl
      }
      return
    }
    stopPolling()
    submitApplication()
    hasSubmitted.current = true
  }, [
    submitCancelApplication,
    submitApplication,
    paymentStatus,
    stopPolling,
    shouldRedirect,
    setSearchParams,
  ])

  useEffect(() => {
    if (!waitingForOtherRun) return

    const startedAt = (waitStartedAt.current ??= Date.now())
    let cancelled = false
    const timer = setTimeout(async () => {
      if (Date.now() - startedAt >= MAX_WAIT_FOR_OTHER_RUN_MS) {
        setGaveUpWaiting(true)
        return
      }
      try {
        const { data } = await client.query({
          query: APPLICATION_APPLICATION,
          variables: { input: { id: application.id }, locale },
          fetchPolicy: 'network-only',
        })
        if (cancelled) return
        if (data?.applicationApplication?.state === application.state) {
          submitApplicationRef.current()
        } else {
          refetchRef.current?.()
        }
      } catch {
        if (!cancelled) setPollAttempt((attempt) => attempt + 1)
      }
    }, WAIT_FOR_OTHER_RUN_MS)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [
    waitingForOtherRun,
    submitError,
    pollAttempt,
    client,
    application.id,
    application.state,
    locale,
  ])

  useEffect(() => {
    if (submitting || isTransitionInProgress(submitError)) return
    waitStartedAt.current = null
    setGaveUpWaiting(false)
  }, [submitting, submitError])

  // A post-payment submission failure keeps the generic error screen below. When
  // the consumer opts in (showSubmitErrorReason) and the TemplateApiError carries
  // a specific, user-facing reason, also surface that reason as a toast so the
  // applicant knows *why* the submission failed. Default off, so it never adds an
  // extra toast for templates that haven't opted in.
  useEffect(() => {
    if (toastedSubmitError.current === submitError) {
      return
    }
    const reason = getSubmitErrorReasonToToast(
      submitError,
      showSubmitErrorReason ?? false,
    )
    if (reason) {
      toast.error(
        `${formatMessage(reason.title)}: ${formatMessage(reason.summary)}`,
      )
      toastedSubmitError.current = submitError
    }
  }, [submitError, formatMessage, showSubmitErrorReason])

  if (pollingError) {
    return <Text>{msg(coreErrorMessages.paymentStatusError)}</Text>
  }

  if (submitError && !waitingForOtherRun) {
    return (
      <Box>
        <Box
          marginTop={4}
          display="flex"
          width="full"
          alignItems="center"
          justifyContent="center"
          style={{
            height: 400,
          }}
        >
          <AlertMessage
            type="error"
            title={msg(coreErrorMessages.paymentSubmitFailed)}
            message={
              <Box className={divWithSmallText}>
                <Markdown>
                  {msg(
                    coreErrorMessages.paymentSubmitFailedDescriptionMarkdown,
                  )}
                </Markdown>
              </Box>
            }
          />
        </Box>
        <Box display="flex" justifyContent="spaceBetween" marginTop={2}>
          <Button
            onClick={() =>
              submitCancelApplication().then(() => {
                window.location.href = window.document.location.href
                  .split('/')
                  .slice(0, -1)
                  .join('/')
              })
            }
          >
            {msg(coreErrorMessages.paymentSubmitRefundExitButtonCaption)}
          </Button>
          <Button onClick={() => refetch?.()}>
            {msg(coreErrorMessages.paymentSubmitRetryButtonCaption)}
          </Button>
        </Box>
      </Box>
    )
  }

  return (
    <Box height="full">
      {isInvoice ? (
        <Box marginBottom={4}>
          <Text variant="h3">
            {msg(coreMessages.paymentPendingInvoiceTitle)}
          </Text>
          <Markdown>
            {msg(coreMessages.paymentPendingInvoiceDescription)}
          </Markdown>
        </Box>
      ) : (
        <Text variant="h3">
          {msg(
            submitting || waitingForOtherRun
              ? coreMessages.paymentSubmittingIndicator
              : coreMessages.paymentPollingIndicator,
          )}
        </Text>
      )}
      <Box
        marginTop={4}
        display="flex"
        width="full"
        alignItems="center"
        justifyContent="center"
        style={{
          height: 400,
        }}
      >
        <LoadingDots size="large" />
      </Box>
    </Box>
  )
}
