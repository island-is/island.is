import { ApolloError, useApolloClient } from '@apollo/client'
import { findProblemInApolloError } from '@island.is/shared/problem'
import { useNavigation } from 'expo-router'
import * as kennitala from 'kennitala'
import React, { useEffect, useRef, useState } from 'react'
import { useIntl } from 'react-intl'
import { Platform, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import styled, { useTheme } from 'styled-components/native'

import { StepUpConfirmation } from '@/components/step-up-confirmation'
import { toast, ToastHost } from '@/components/toast'
import {
  HealthDirectorateMedicineDelegationStepUpStatus,
  useCheckMedicineDelegationStepUpMutation,
  useGetMedicineDelegationsLazyQuery,
  useIdentityQueryLazyQuery,
  usePostMedicineDelegationMutation,
} from '@/graphql/types/schema'
import { useLocale } from '@/hooks/use-locale'
import { StepUpStart, StepUpStatus } from '@/hooks/use-step-up'
import {
  Button,
  Checkbox,
  DatePickerInput,
  FilterChip,
  TextField,
  Typography,
} from '@/ui'
import addMonths from 'date-fns/addMonths'
import addYears from 'date-fns/addYears'
import { StackScreen } from '../../../../../../components/stack-screen'

const Host = styled(View)`
  flex: 1;
`

const Content = styled(ScrollView)`
  flex: 1;
`

const FormContainer = styled(View)`
  padding-horizontal: ${({ theme }) => theme.spacing[2]}px;
`

const Header = styled(View)`
  margin-bottom: ${({ theme }) => theme.spacing[2]}px;
`

const Fields = styled(View)`
  gap: ${({ theme }) => theme.spacing[2]}px;
`

const ValidityHeading = styled(Typography)`
  margin-bottom: ${({ theme }) => theme.spacing[2]}px;
  /* The checkbox brings its own 16px of vertical padding, so this only tops
     it up to a section gap instead of doubling it. */
  margin-top: ${({ theme }) => theme.spacing[1]}px;
`

const QuickLabelsContainer = styled(View)`
  flex-direction: row;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing[1]}px;
`

const QuickLabel = styled(View)`
  flex: 1;
`

const Actions = styled(View)`
  margin-top: ${({ theme }) => theme.spacing[3]}px;
`

const QUICK_LABEL_TYPE = {
  Months: 'Months',
  Years: 'Years',
} as const

type QuickLabelType = typeof QUICK_LABEL_TYPE[keyof typeof QUICK_LABEL_TYPE]

const DELEGATE_ERROR =
  'health.medicineDelegation.form.delegateMedicineDelegationError'

const REFETCH_ON_SAVE = ['GetMedicineDelegations']

type DelegationInput = {
  nationalId: string
  from: string
  to: string
  lookup: boolean
}

/** Waiting for electronic ID: nothing is saved until a check confirms it. */
type PendingStepUp = {
  authReqId: string
  start: StepUpStart
  /** As it was sent: the confirmation is bound to it, to the millisecond. */
  input: DelegationInput
  /** Whom it's for, as sent: the form can be changed until the step-up starts. */
  name: string
  // A matching delegation from before can't tell us this one was saved.
  savedBefore: Promise<boolean>
  attempt: number
}

// As UTC days, as the dates are sent: abroad, the local time zone can move
// a date to the day before.
const sameDay = (a: string | null | undefined, b: string) =>
  a != null &&
  new Date(a).toISOString().slice(0, 10) ===
    new Date(b).toISOString().slice(0, 10)

export default function MedicineDelegationFormScreen() {
  const intl = useIntl()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const navigation = useNavigation()
  const client = useApolloClient()

  const [nationalId, setNationalId] = useState('')
  const [name, setName] = useState('')
  const [dateFrom, setDateFrom] = useState<Date | undefined>(new Date())
  const [dateTo, setDateTo] = useState<Date | undefined>()
  const [nameError, setNameError] = useState<string | undefined>()
  const [lookup, setLookup] = useState(false)

  const [
    delegateMedicineDelegation,
    { loading: loadingDelegateMedicineDelegation },
  ] = usePostMedicineDelegationMutation({
    // Not while a step-up waits: nothing is saved until it's confirmed.
    refetchQueries: ({ data }) =>
      data?.healthDirectorateMedicineDelegationCreate.success
        ? REFETCH_ON_SAVE
        : [],
  })
  const [checkMedicineDelegationStepUp] =
    useCheckMedicineDelegationStepUpMutation({
      // Not awaited: a refetch that fails would fail the check that saved.
      refetchQueries: ({ data }) =>
        data?.healthDirectorateMedicineDelegationCheckStepUp.success
          ? REFETCH_ON_SAVE
          : [],
    })
  const [getDelegations] = useGetMedicineDelegationsLazyQuery({
    fetchPolicy: 'network-only',
  })
  const locale = useLocale()
  const [pendingStepUp, setPendingStepUp] = useState<PendingStepUp>()

  // Closed, or on the way: a check can save after its step-up was cancelled,
  // and by then this screen may be gone.
  const isClosed = useRef(false)
  useEffect(() => {
    isClosed.current = false
    return () => {
      isClosed.current = true
    }
  }, [])

  // One start at a time: a second tap before the answer would send the phone
  // a second request, and only the last one is watched.
  const isStarting = useRef(false)
  // Moves on with each start and cancel, so a late answer to a step-up the
  // person has left is ignored.
  const attempt = useRef(0)

  const [getIdentity, { loading: loadingNames }] = useIdentityQueryLazyQuery({
    onCompleted: ({ identity }) => {
      if (identity?.name) {
        setName(identity.name)
        setNameError(undefined)
      } else {
        setNameError(
          intl.formatMessage({
            id: 'health.medicineDelegation.form.nameNotFound',
          }),
        )
      }
    },
    onError: () => {
      setNameError(
        intl.formatMessage({ id: 'health.medicineDelegation.form.nameError' }),
      )
    },
  })

  const changeNationalId = (value: string) => {
    setNationalId(value)
    if (value.length !== 10) {
      setName('')
      setNameError(undefined)
      return
    }

    if (!kennitala.isValid(value)) {
      setNameError(
        intl.formatMessage({
          id: 'health.medicineDelegation.form.invalidNationalId',
        }),
      )
      return
    }

    getIdentity({
      variables: { input: { nationalId: value.replace('-', '') } },
    })
  }

  const isValid =
    nationalId.trim() !== '' && name.trim() !== '' && !!dateFrom && !!dateTo

  const close = () => {
    if (isClosed.current) {
      return
    }
    isClosed.current = true
    // This screen, not whatever is on top: a check can confirm while the app
    // lock covers it.
    navigation.goBack()
  }

  const wasSaved = async (input: DelegationInput) => {
    const { data, error } = await getDelegations({
      variables: {
        locale,
        input: { status: ['active', 'awaitingApproval'] },
      },
    })
    if (error) {
      throw error
    }
    return (
      data?.healthDirectorateMedicineDelegations?.items?.some(
        (item) =>
          item.nationalId === input.nationalId &&
          (item.lookup ?? false) === input.lookup &&
          sameDay(item.dates?.from, input.from) &&
          sameDay(item.dates?.to, input.to),
      ) ?? false
    )
  }

  /** The answer to the check that saved can be lost, and later ones then fail. */
  const savedByThisStepUp = async ({ input, savedBefore }: PendingStepUp) =>
    !(await savedBefore) && (await wasSaved(input).catch(() => false))

  // Saved by a check whose answer was lost, and the list's refetch with it.
  // Not awaited: a list that fails to load doesn't undo the save.
  const closeRecovered = () => {
    client.refetchQueries({ include: REFETCH_ON_SAVE }).catch(() => undefined)
    close()
  }

  const createMedicineDelegation = async () => {
    if (!isValid || !dateFrom || !dateTo || isStarting.current) {
      return
    }
    // Kept as sent: the step-up's checks must send exactly the same.
    const input: DelegationInput = {
      nationalId,
      from: dateFrom.toISOString(),
      to: dateTo.toISOString(),
      lookup,
    }
    const thisAttempt = ++attempt.current
    isStarting.current = true

    try {
      const { data } = await delegateMedicineDelegation({
        variables: { input },
      })
      if (thisAttempt !== attempt.current) {
        return
      }
      const result = data?.healthDirectorateMedicineDelegationCreate

      if (result?.stepUp) {
        const { authReqId, ...start } = result.stepUp
        setPendingStepUp({
          authReqId,
          start,
          input,
          name,
          savedBefore: wasSaved(input).catch(() => true),
          attempt: thisAttempt,
        })
        return
      }
      if (result?.success) {
        close()
        return
      }
      toast.error(intl.formatMessage({ id: DELEGATE_ERROR }), {
        duration: 5000,
      })
    } catch (error) {
      if (thisAttempt !== attempt.current) {
        return
      }
      // A step-up that can't be started, e.g. the identity server doesn't
      // offer it to this person yet.
      const isUnavailable =
        findProblemInApolloError(error as ApolloError)?.status === 403
      toast.error(
        intl.formatMessage({
          id: isUnavailable ? 'stepUp.unavailable' : DELEGATE_ERROR,
        }),
        { duration: 5000 },
      )
    } finally {
      isStarting.current = false
    }
    // Back to the form with the error, also when retrying a step-up.
    setPendingStepUp(undefined)
  }

  const cancelStepUp = () => {
    attempt.current++
    setPendingStepUp(undefined)
  }

  const checkStepUp = async (): Promise<StepUpStatus> => {
    if (!pendingStepUp) {
      return 'pending'
    }
    const { authReqId, input } = pendingStepUp
    // The delegations from before must be known before this check can save.
    await pendingStepUp.savedBefore
    // Cancelled or closed meanwhile: not sent, as it could still save.
    if (pendingStepUp.attempt !== attempt.current || isClosed.current) {
      return 'pending'
    }

    let result
    try {
      const { data } = await checkMedicineDelegationStepUp({
        variables: { input: { authReqId, delegation: input } },
      })
      result = data?.healthDirectorateMedicineDelegationCheckStepUp
    } catch (error) {
      // Whatever the error: this may be the check that saved, and the last
      // check has no later one to find it.
      if (await savedByThisStepUp(pendingStepUp)) {
        closeRecovered()
        return 'confirmed'
      }
      throw error
    }

    switch (result?.status) {
      case HealthDirectorateMedicineDelegationStepUpStatus.Confirmed:
        if (!result.success) {
          return 'failed'
        }
        // Here and not only in onConfirmed, which is skipped once the
        // step-up has been cancelled.
        close()
        return 'confirmed'
      case HealthDirectorateMedicineDelegationStepUpStatus.Denied:
        return 'denied'
      case HealthDirectorateMedicineDelegationStepUpStatus.Expired:
        if (await savedByThisStepUp(pendingStepUp)) {
          closeRecovered()
          return 'confirmed'
        }
        return 'expired'
      default:
        return 'pending'
    }
  }

  const getQuickLabels = (value: number, type: QuickLabelType) => {
    return intl.formatMessage(
      {
        id: 'health.medicineDelegation.form.x' + type,
      },
      {
        [type.toLowerCase()]: value,
      },
    )
  }
  const quickLabels: { value: number; type: QuickLabelType }[] = [
    {
      value: 6,
      type: QUICK_LABEL_TYPE.Months,
    },
    {
      value: 1,
      type: QUICK_LABEL_TYPE.Years,
    },
    {
      value: 2,
      type: QUICK_LABEL_TYPE.Years,
    },
    {
      value: 3,
      type: QUICK_LABEL_TYPE.Years,
    },
  ]

  const getQuickSelectDate = (value: number, type: QuickLabelType) => {
    const currentTime = dateFrom?.getTime() ?? new Date().getTime()

    return type === QUICK_LABEL_TYPE.Months
      ? addMonths(currentTime, value)
      : addYears(currentTime, value)
  }

  // In place of the form while the person approves on their phone, as the
  // root: nested in another view, a sheet sizes it to the whole screen.
  if (pendingStepUp) {
    return (
      <>
        <StackScreen closeable />
        <StepUpConfirmation
          key={pendingStepUp.authReqId}
          stepUp={pendingStepUp.start}
          context={intl.formatMessage(
            { id: 'health.medicineDelegation.form.stepUpContext' },
            { name: pendingStepUp.name },
          )}
          check={checkStepUp}
          onConfirmed={close}
          onRetry={createMedicineDelegation}
          isRetrying={loadingDelegateMedicineDelegation}
          onCancel={cancelStepUp}
          failedMessage={intl.formatMessage({ id: DELEGATE_ERROR })}
        />
      </>
    )
  }

  return (
    <Host>
      <StackScreen closeable />
      <Content
        keyboardShouldPersistTaps="handled"
        // The kennitala field opens a number pad, which has no return key to
        // close the keyboard with, so a drag is what closes it. On iOS that is
        // a drag down over the keyboard itself, leaving the rest of the form
        // free to scroll; Android has no interactive mode, so any drag closes.
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        // Inset the form by the keyboard so every field - and the submit
        // button - can still be scrolled into the space above it.
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        contentContainerStyle={{
          paddingBottom: theme.spacing[2] + insets.bottom,
        }}
      >
        <FormContainer>
          <Header>
            <Typography variant="heading5">
              {intl.formatMessage({
                id: 'health.medicineDelegation.form.subtitle',
              })}
            </Typography>
          </Header>
          <Fields>
            <TextField
              label={intl.formatMessage({
                id: 'health.medicineDelegation.form.nationalIdLabel',
              })}
              value={nationalId}
              onChange={changeNationalId}
              keyboardType="number-pad"
              maxLength={10}
              inputMode="numeric"
              loading={loadingNames}
              errorMessage={nameError}
            />
            <TextField
              readOnly={true}
              label={intl.formatMessage({
                id: 'health.medicineDelegation.form.nameLabel',
              })}
              value={name}
              editable={false}
            />
          </Fields>
          <Checkbox
            label={intl.formatMessage({
              id: 'health.medicineDelegation.form.lookupLabel',
            })}
            checked={lookup}
            onPress={() => setLookup((prev) => !prev)}
            borderBottom={false}
          />
          <ValidityHeading variant="heading5">
            {intl.formatMessage({
              id: 'health.medicineDelegation.form.validityLabel',
            })}
          </ValidityHeading>
          <Fields>
            <QuickLabelsContainer>
              {quickLabels.map((label) => (
                <QuickLabel key={label.value}>
                  <FilterChip
                    title={getQuickLabels(label.value, label.type)}
                    onPress={() => {
                      setDateTo(getQuickSelectDate(label.value, label.type))
                    }}
                    active={
                      dateTo?.getTime() ===
                      getQuickSelectDate(label.value, label.type)?.getTime()
                    }
                  />
                </QuickLabel>
              ))}
            </QuickLabelsContainer>
            <DatePickerInput
              label={intl.formatMessage({
                id: 'health.medicineDelegation.form.dateFromLabel',
              })}
              placeholder={intl.formatMessage({
                id: 'health.medicineDelegation.form.dateFromPlaceholder',
              })}
              minimumDate={new Date()}
              selectedDate={dateFrom}
              onSelectDate={setDateFrom}
            />
            <DatePickerInput
              label={intl.formatMessage({
                id: 'health.medicineDelegation.form.dateToLabel',
              })}
              placeholder={intl.formatMessage({
                id: 'health.medicineDelegation.form.dateToPlaceholder',
              })}
              minimumDate={dateFrom ?? new Date()}
              selectedDate={dateTo}
              onSelectDate={setDateTo}
            />
          </Fields>
          <Actions>
            <Button
              title={intl.formatMessage({
                id: 'health.medicineDelegation.form.submit',
              })}
              onPress={createMedicineDelegation}
              disabled={!isValid || loadingDelegateMedicineDelegation}
              loading={loadingDelegateMedicineDelegation}
              style={{ alignSelf: 'stretch' }}
            />
          </Actions>
        </FormContainer>
      </Content>
      <ToastHost ignoreTabBar />
    </Host>
  )
}
