import { useEffect, useMemo, useRef, useState } from 'react'

import { AlertMessage, Box, Text, toast } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Modal } from '@island.is/react/components'
import { m as coreMessages } from '@island.is/portals/core'
import { findProblemInApolloError } from '@island.is/shared/problem'

import { m } from '../../lib/messages'
import { defaultExtendedValidTo } from '../../lib/expiry'
import {
  canSelectScope,
  useSensitiveScopesAvailability,
} from '../../hooks/useCanGrantSensitiveScopes'
import { useCreateAuthDelegationsMutation } from '../../screens/GrantAccessNew/GrantAccessNew.generated'
import { DelegationsFormFooter } from '../delegations/DelegationsFormFooter'
import {
  StepUpAuthentication,
  StepUpMethod,
  StepUpStart,
} from '../StepUpAuthentication/StepUpAuthentication'
import { useDelegationConfirmationStepUp } from '../StepUpAuthentication/useDelegationConfirmationStepUp'
import { ExtensionScopesTable } from './ExtensionScopesTable'
import { PersonSection } from './PersonSection'
import {
  ExtendablePerson,
  ExtendableScope,
  getExtendableScopes,
  toExtensionRow,
} from './types'

const isSelectable = (
  scope: ExtendableScope,
  canGrantSensitiveScopes: boolean,
) =>
  canSelectScope(
    { requiresConfirmation: !!scope.apiScope?.requiresConfirmation },
    canGrantSensitiveScopes,
  )

/** The grantor extends scopes they gave that are running out, without a request. */
export const ExtendDelegationModal = ({
  person,
  onClose,
}: {
  person: ExtendablePerson | null
  onClose: () => void
}) => {
  const { formatMessage } = useLocale()
  const scopes = useMemo(() => getExtendableScopes(person), [person])
  const { canGrant: canGrantSensitiveScopes, reason: sensitiveUnavailable } =
    useSensitiveScopesAvailability()

  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [newValidTo, setNewValidTo] = useState<Record<string, Date>>({})
  const [stepUp, setStepUp] = useState<{
    confirmationId: string
    start: StepUpStart
  }>()
  const { check } = useDelegationConfirmationStepUp(stepUp?.confirmationId)

  // A session is one opening of the modal for one person. Refetched data for the
  // same person must not reset the form or a step-up in progress.
  const sessionKey = person?.nationalId ?? null
  const session = useRef(0)
  const latestScopes = useRef(scopes)
  latestScopes.current = scopes

  useEffect(() => {
    session.current += 1
    setStepUp(undefined)
    setNewValidTo(
      Object.fromEntries(
        latestScopes.current.map((scope) => [
          scope.name,
          defaultExtendedValidTo(scope.validTo),
        ]),
      ),
    )
  }, [sessionKey])

  useEffect(() => {
    setSelected(
      Object.fromEntries(
        latestScopes.current.map((scope) => [
          scope.name,
          isSelectable(scope, canGrantSensitiveScopes),
        ]),
      ),
    )
  }, [sessionKey, canGrantSensitiveScopes])

  const selectedScopes = scopes.filter(
    (scope) =>
      selected[scope.name] && isSelectable(scope, canGrantSensitiveScopes),
  )
  const hasSensitiveScopeSelected = selectedScopes.some(
    (scope) => scope.apiScope?.requiresConfirmation,
  )
  const hasUnavailableSensitiveScopes =
    !canGrantSensitiveScopes &&
    !!sensitiveUnavailable &&
    scopes.some((scope) => scope.apiScope?.requiresConfirmation)

  const [createDelegations, { loading, client }] =
    useCreateAuthDelegationsMutation({
      refetchQueries: ['AuthDelegationsGroupedByIdentityOutgoing'],
    })

  const onExtend = async () => {
    if (!person || selectedScopes.length === 0) return
    const submittedIn = session.current
    try {
      const { data } = await createDelegations({
        variables: {
          input: {
            toNationalIds: [person.nationalId],
            scopes: selectedScopes.map((scope) => ({
              name: scope.name,
              domainName: scope.domain?.name ?? '',
              validTo: newValidTo[scope.name],
            })),
          },
        },
      })
      if (submittedIn !== session.current) return
      const [held] =
        data?.createAuthDelegations?.flatMap((delegation) =>
          delegation.__typename === 'AuthCustomDelegation'
            ? delegation.pendingConfirmations ?? []
            : [],
        ) ?? []
      if (held) {
        setStepUp({
          confirmationId: held.id,
          start: {
            ...held.authentication,
            method: held.authentication.method as StepUpMethod,
          },
        })
        return
      }
      toast.success(formatMessage(m.extendDelegationSuccess))
      onClose()
    } catch (error) {
      if (submittedIn !== session.current) return
      const status = findProblemInApolloError(error as never)?.status
      toast.error(
        formatMessage(
          status === 403 ? m.stepUpUnavailable : coreMessages.somethingWrong,
        ),
      )
    }
  }

  const onStepUpConfirmed = () => {
    toast.success(formatMessage(m.stepUpConfirmed))
    void client.refetchQueries({
      include: ['AuthDelegationsGroupedByIdentityOutgoing'],
    })
    onClose()
  }

  return (
    <Modal
      id="extend-delegation-modal"
      label={formatMessage(m.extendDelegationTitle)}
      title={stepUp ? undefined : formatMessage(m.extendDelegationTitle)}
      eyebrow={
        stepUp ? undefined : formatMessage(coreMessages.digitalDelegations)
      }
      size={stepUp ? 'small' : 'default'}
      isVisible={person !== null}
      onClose={onClose}
      closeButtonLabel={formatMessage(m.closeModal)}
    >
      {person && stepUp && (
        <Box paddingBottom={[3, 3, 6]}>
          <StepUpAuthentication
            key={stepUp.confirmationId}
            stepUp={stepUp.start}
            check={check}
            onConfirmed={onStepUpConfirmed}
            onRetry={onExtend}
            retrying={loading}
            context={formatMessage(m.stepUpContext)}
            onBack={onClose}
          />
        </Box>
      )}
      {person && !stepUp && (
        <>
          <Box
            display="flex"
            flexDirection="column"
            rowGap={[3, 3, 4]}
            marginTop={2}
          >
            <PersonSection
              title={formatMessage(m.delegationHolder)}
              name={person.name}
              nationalId={person.nationalId}
            />

            <Box display="flex" flexDirection="column" rowGap={2}>
              <Text variant="h5">{formatMessage(m.expiringScopesTitle)}</Text>
              <ExtensionScopesTable
                rows={scopes.map((scope) => ({
                  ...toExtensionRow(scope),
                  newValidTo: newValidTo[scope.name] ?? null,
                  disabled: !isSelectable(scope, canGrantSensitiveScopes),
                }))}
                selected={selected}
                onToggle={(name) =>
                  setSelected((prev) => ({ ...prev, [name]: !prev[name] }))
                }
                onChangeNewValidTo={(name, date) =>
                  setNewValidTo((prev) => ({ ...prev, [name]: date }))
                }
              />
            </Box>

            {hasSensitiveScopeSelected && (
              <AlertMessage
                type="warning"
                title={formatMessage(m.sensitiveScopesSelectedTitle)}
                message={formatMessage(m.confirmAccessSensitiveStepUpMessage)}
              />
            )}
            {hasUnavailableSensitiveScopes && (
              <AlertMessage
                type="info"
                title={formatMessage(m.sensitiveScopesUnavailableTitle)}
                message={formatMessage(
                  sensitiveUnavailable === 'card_session'
                    ? m.sensitiveScopesUnavailableMessage
                    : m.sensitiveScopesNotAvailableMessage,
                )}
              />
            )}
          </Box>

          <Box position="sticky" bottom={0} background="white">
            <DelegationsFormFooter
              loading={loading}
              disabled={selectedScopes.length === 0}
              divider={false}
              showShadow={false}
              onCancel={onClose}
              onConfirm={onExtend}
              confirmIcon="checkmark"
              confirmLabel={formatMessage(m.extendDelegationButton)}
              containerPaddingBottom={[3, 3, 4]}
            />
          </Box>
        </>
      )}
    </Modal>
  )
}
