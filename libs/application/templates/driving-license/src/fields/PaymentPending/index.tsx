import { FC, useEffect, useRef, useState } from 'react'
import { useApolloClient } from '@apollo/client'
import {
  coreErrorMessages,
  getValueViaPath,
  getErrorReasonIfPresent,
} from '@island.is/application/core'
import { APPLICATION_APPLICATION } from '@island.is/application/graphql'
import {
  CustomField,
  DefaultEvents,
  FieldBaseProps,
} from '@island.is/application/types'
import { Box, Button, Text } from '@island.is/island-ui/core'
import { m } from '../../lib/messages'
import { useSubmitApplication, usePaymentStatus } from './hooks'
import { getRedirectUrl, isComingFromRedirect } from './util'
import { PersonsOnComputers } from '@island.is/application/assets/graphics'
import { useLocale } from '@island.is/localization'
import {
  findProblemInApolloError,
  ProblemType,
} from '@island.is/shared/problem'

const WAIT_FOR_OTHER_RUN_MS = 5000
const MAX_WAIT_FOR_OTHER_RUN_MS = 2 * 60 * 1000

export interface Props extends FieldBaseProps {
  field: CustomField
}

export const PaymentPending: FC<Props> = (props) => {
  const { application, refetch } = props
  const { formatMessage } = useLocale()

  const paymentUrl = getValueViaPath<string>(
    application.externalData,
    'createCharge.data.paymentUrl',
  )

  const [submitBack, { error: backError }] = useSubmitApplication({
    application,
    refetch,
    event: DefaultEvents.ABORT,
  })

  const fromRedirect = isComingFromRedirect()

  useEffect(() => {
    if (!fromRedirect && !paymentUrl) {
      submitBack()
    }
  }, [paymentUrl, submitBack, fromRedirect])

  if (!paymentUrl || backError) {
    return (
      <PaymentError
        title={formatMessage(m.submitErrorTitle)}
        errorMessage={formatMessage(m.submitErrorMessage)}
        buttonCaption={formatMessage(m.submitErrorButtonCaption)}
      />
    )
  } else if (isComingFromRedirect()) {
    return <PollingForPayment {...props} />
  } else {
    return (
      <ForwardToPaymentFlow
        url={getRedirectUrl(paymentUrl)}
        message={formatMessage(m.forwardingToPayment)}
      />
    )
  }
}

const ForwardToPaymentFlow: FC<{ url: string; message: string }> = ({
  url,
  message,
}) => {
  useEffect(() => {
    window.document.location.href = url
  }, [url])

  return <Text>{message}</Text>
}

const PollingForPayment: FC<Props> = ({ error, application, refetch }) => {
  const { formatMessage, lang: locale } = useLocale()
  const client = useApolloClient()

  const { paymentStatus, stopPolling, pollingError } = usePaymentStatus(
    application.id,
  )

  const [submitApplication, { error: submitError }] = useSubmitApplication({
    application,
    refetch,
    event: DefaultEvents.SUBMIT,
  })

  const transitionInProgress = !!findProblemInApolloError(submitError, [
    ProblemType.TRANSITION_IN_PROGRESS,
  ])
  const [gaveUpWaiting, setGaveUpWaiting] = useState(false)
  const waitingForOtherRun = transitionInProgress && !gaveUpWaiting
  const waitStartedAt = useRef<number | null>(null)

  useEffect(() => {
    if (!waitingForOtherRun) return

    const giveUpAt =
      (waitStartedAt.current ??= Date.now()) + MAX_WAIT_FOR_OTHER_RUN_MS
    let cancelled = false

    const wait = async () => {
      while (Date.now() < giveUpAt) {
        await new Promise((resolve) =>
          setTimeout(resolve, WAIT_FOR_OTHER_RUN_MS),
        )
        if (cancelled) return
        try {
          const { data } = await client.query({
            query: APPLICATION_APPLICATION,
            variables: { input: { id: application.id }, locale },
            fetchPolicy: 'network-only',
          })
          if (cancelled) return
          if (data?.applicationApplication?.state !== application.state) {
            refetch?.()
          }
        } catch {
          if (cancelled) return
        }
      }
      if (!cancelled) setGaveUpWaiting(true)
    }

    wait()
    return () => {
      cancelled = true
    }
  }, [
    waitingForOtherRun,
    client,
    application.id,
    application.state,
    locale,
    refetch,
  ])

  // automatically go to done state if payment has been fulfilled
  useEffect(() => {
    if (!paymentStatus.fulfilled) {
      return
    }

    stopPolling()

    submitApplication()
  }, [submitApplication, paymentStatus, stopPolling])

  if (pollingError) {
    return <Text>{formatMessage(m.examplePaymentPendingFieldError)}</Text>
  }

  if (submitError && !waitingForOtherRun) {
    const problem = findProblemInApolloError(submitError)
    const errorReason =
      problem && 'errorReason' in problem
        ? getErrorReasonIfPresent(problem.errorReason)
        : null

    return (
      <PaymentError
        title={formatMessage(errorReason?.title ?? m.submitErrorTitle)}
        errorMessage={formatMessage(
          transitionInProgress
            ? coreErrorMessages.transitionInProgress
            : errorReason?.summary ?? m.submitErrorMessage,
        )}
        buttonCaption={formatMessage(m.submitErrorButtonCaption)}
        onClick={() => refetch?.()}
      />
    )
  }

  return (
    <>
      {error && { error }}
      <Box>
        <Text variant="h3">{formatMessage(m.paymentPendingDescription)}</Text>
        <PersonsOnComputers />
      </Box>
    </>
  )
}

const PaymentError: FC<{
  title: string | string[]
  errorMessage: string | string[]
  buttonCaption: string | string[]
  onClick?: () => unknown
}> = ({ title, errorMessage, buttonCaption, onClick }) => (
  <Box>
    <Text variant="h3">{title}</Text>
    <Text marginBottom="p2">{errorMessage}</Text>
    {onClick && <Button onClick={onClick}>{buttonCaption}</Button>}
  </Box>
)
