import { useQuery } from '@apollo/client'
import {
  AuthScopeCategoryBySlugDocument,
  AuthScopeCategoryBySlugQuery,
  AuthScopeTagBySlugDocument,
  AuthScopeTagBySlugQuery,
} from '../ServiceCategories/ServiceCategories.generated'
import { useLocale, useNamespaces } from '@island.is/localization'
import { useParams } from 'react-router-dom'
import { IntroHeader } from '@island.is/portals/core'
import { ScopesTable } from '../../components/ScopesTable/ScopesTable'
import {
  AlertMessage,
  Box,
  Button,
  SkeletonLoader,
  Text,
} from '@island.is/island-ui/core'
import { m } from '../../lib/messages'
import { AuthApiScope, AuthDelegationDirection } from '@island.is/api/schema'
import { useDelegationForm } from '../../context/DelegationFormContext'
import {
  canSelectScope,
  useSensitiveScopesAvailability,
} from '../../hooks/useCanGrantSensitiveScopes'
import add from 'date-fns/add'
import { useEffect, useState } from 'react'
import { AccessRecipients } from '../../components/GrantAccessSteps/AccessRecipients'
import { FlowStep, FlowStepper } from '@island.is/island-ui/core'
import { useForm } from 'react-hook-form'
import { AccessPeriod } from '../../components/GrantAccessSteps/AccessPeriod'
import { ConfirmAccessModal } from '../../components/modals/ConfirmAccessModal'

export const CategoryDetails = () => {
  useNamespaces(['sp.access-control-delegations'])
  const { lang } = useLocale()
  const { slug } = useParams()
  const { formatMessage } = useLocale()
  const [showFlow, setShowFlow] = useState(false)
  const [isConfirmModalVisible, setIsConfirmModalVisible] = useState(false)

  const {
    data: categoriesData,
    loading: categoriesLoading,
    error: categoriesError,
  } = useQuery<AuthScopeCategoryBySlugQuery>(AuthScopeCategoryBySlugDocument, {
    variables: {
      slug: slug ?? '',
      lang,
      direction: AuthDelegationDirection.outgoing,
    },
    skip: !slug,
  })
  const {
    data: tagsData,
    loading: tagsLoading,
    error: tagsError,
  } = useQuery<AuthScopeTagBySlugQuery>(AuthScopeTagBySlugDocument, {
    variables: {
      slug: slug ?? '',
      lang,
      direction: AuthDelegationDirection.outgoing,
    },
    skip: !slug,
  })
  const {
    selectedScopes,
    setSelectedScopes,
    setIdentities,
    clearForm,
  } = useDelegationForm()
  const defaultDate = add(new Date(), { years: 1 })

  const data =
    categoriesData?.authScopeCategoryBySlug ?? tagsData?.authScopeTagBySlug

  const loading = categoriesLoading || tagsLoading
  const error = categoriesError || tagsError

  const {
    canGrant: canGrantSensitiveScopes,
    reason: sensitiveUnavailable,
  } = useSensitiveScopesAvailability()

  const onSelectScope = (scope: AuthApiScope) => {
    if (selectedScopes.some((s) => s.name === scope.name)) {
      setSelectedScopes(selectedScopes.filter((s) => s.name !== scope.name))
    } else if (canSelectScope(scope, canGrantSensitiveScopes)) {
      setSelectedScopes([...selectedScopes, { ...scope, validTo: defaultDate }])
    }
  }

  // clear the state on unmount
  useEffect(() => {
    return () => clearForm()
  }, [clearForm])

  const methods = useForm({
    mode: 'onChange',
    defaultValues: {
      identities: [{ nationalId: '', name: '' }],
    },
  })
  const { formState, watch } = methods

  const watchIdentities = watch('identities')

  const steps: FlowStep[] = [
    {
      id: 'access-recipients',
      name: formatMessage(m.chooseRecipientsLabel),
      content: <AccessRecipients methods={methods} />,
      onContinue: () => {
        setIdentities(watchIdentities)
      },
      continueButtonDisabled:
        !formState.isValid ||
        watchIdentities.some(
          (identity) => identity.nationalId.length < 10 || !identity.name,
        ),
      continueButtonLabel: formatMessage(m.choosePeriodButtonLabel),
      continueButtonIcon: 'arrowForward',
    },
    {
      id: 'select-period',
      name: formatMessage(m.choosePeriodLabel),
      content: <AccessPeriod />,
      onContinue: () => {
        setIsConfirmModalVisible(true)
      },
      continueButtonLabel: formatMessage(m.confirmAccessButtonLabel),
      continueButtonIcon: 'checkmark',
    },
  ]

  return (
    !error && (
      <div>
        <IntroHeader
          title={data?.title ?? ''}
          intro={data?.description ?? ''}
        />

        {!showFlow && (
          <>
            <Text variant="h5">{formatMessage(m.delegationsThatSuit)}</Text>
            {sensitiveUnavailable &&
              data?.scopes?.some((scope) => scope.requiresConfirmation) && (
                <Box paddingTop={2}>
                  <AlertMessage
                    type="info"
                    title={formatMessage(m.sensitiveScopesUnavailableTitle)}
                    message={formatMessage(
                      sensitiveUnavailable === 'card_session'
                        ? m.sensitiveScopesUnavailableMessage
                        : m.sensitiveScopesNotAvailableMessage,
                    )}
                  />
                </Box>
              )}
            <Box paddingTop={2} paddingBottom={4}>
              <ScopesTable
                scopes={data?.scopes as AuthApiScope[]}
                showCheckbox
                showSelectAll
                onSelectScope={onSelectScope}
              />
              {loading && (
                <SkeletonLoader width="100%" height={50} repeat={4} />
              )}
            </Box>
            <Button
              variant="primary"
              disabled={selectedScopes.length === 0}
              onClick={() => setShowFlow(true)}
              icon="personAdd"
              iconType="outline"
            >
              {formatMessage(m.grantDelegation)}{' '}
              {selectedScopes.length > 0 ? `(${selectedScopes.length})` : ''}
            </Button>
          </>
        )}
        {showFlow && (
          <FlowStepper
            steps={steps}
            cancelButtonLabel={formatMessage(m.buttonCancel)}
            onCancel={() => setShowFlow(false)}
            backButtonLabel={formatMessage(m.backButton)}
          />
        )}
        <ConfirmAccessModal
          onClose={() => setIsConfirmModalVisible(false)}
          isVisible={isConfirmModalVisible}
        />
      </div>
    )
  )
}
