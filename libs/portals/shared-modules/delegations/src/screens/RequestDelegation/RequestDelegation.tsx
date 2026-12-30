import { useEffect, useRef, useState } from 'react'
import { FormProvider, useForm, UseFormReturn } from 'react-hook-form'
import { defineMessage } from 'react-intl'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { isCompany } from 'kennitala'

import {
  AlertMessage,
  Box,
  FlowStep,
  FlowStepper,
  Text,
  toast,
} from '@island.is/island-ui/core'
import {
  InputController,
  SelectController,
} from '@island.is/shared/form-fields'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  takeDelegationRequestGrantor,
  DELEGATION_REQUEST_SCOPES_PARAM,
  IntroHeader,
} from '@island.is/portals/core'
import { useUserInfo } from '@island.is/react-spa/bff'

import { m } from '../../lib/messages'
import { DelegationPaths } from '../../lib/paths'
import { useDelegationForm } from '../../context'
import { AccessScopes } from '../../components/GrantAccessSteps/AccessScopes'
import { AccessRecipients } from '../../components/GrantAccessSteps/AccessRecipients'
import { AccessPeriod } from '../../components/GrantAccessSteps/AccessPeriod'
import { RequestConfirmModal } from '../../components/modals/RequestConfirmModal'
import { useAuthDelegationRequestEligibilityQuery } from '../../components/delegationRequests/DelegationRequests.generated'
import { getRequestLimitMessage } from '../../lib/delegationRequestErrors'
import { GrantorType, RELATIONSHIP_OPTIONS } from '../../lib/relationships'

interface RequestDetailsFormData {
  relationship: string
  reason: string
}

const RequestDetails = ({
  methods,
  grantorType,
}: {
  methods: UseFormReturn<RequestDetailsFormData>
  grantorType?: GrantorType
}) => {
  const { formatMessage } = useLocale()
  const { control } = methods

  const relationshipOptions = RELATIONSHIP_OPTIONS.filter(
    (o) => !grantorType || o.grantorTypes.includes(grantorType),
  )

  const selectedRelationship = methods.watch('relationship')
  useEffect(() => {
    if (
      selectedRelationship &&
      !relationshipOptions.some((o) => o.value === selectedRelationship)
    ) {
      methods.setValue('relationship', '', { shouldValidate: true })
    }
  }, [selectedRelationship, relationshipOptions, methods])

  return (
    <FormProvider {...methods}>
      <Box display="flex" flexDirection="column" rowGap={2} marginTop={2}>
        <Text variant="h3">{formatMessage(m.requestDetailsTitle)}</Text>
        <Box display="flex" flexDirection="column" rowGap={3}>
          <SelectController
            id="relationship"
            name="relationship"
            label={formatMessage(m.requestRelationshipLabel)}
            placeholder={formatMessage(m.requestRelationshipPlaceholder)}
            backgroundColor="blue"
            options={relationshipOptions.map((o) => ({
              value: o.value,
              label: formatMessage(o.label),
            }))}
            rules={{
              required: {
                value: true,
                message: formatMessage(m.requestRelationshipRequired),
              },
            }}
          />
          <InputController
            control={control}
            id="reason"
            name="reason"
            label={formatMessage(m.requestReasonLabel)}
            placeholder={formatMessage(m.requestReasonPlaceholder)}
            textarea
            rows={3}
            maxLength={1024}
            backgroundColor="blue"
            rules={{
              required: {
                value: true,
                message: formatMessage(m.requestReasonRequired),
              },
            }}
          />
        </Box>
      </Box>
    </FormProvider>
  )
}

const RequestDelegation = () => {
  useNamespaces(['sp.access-control-delegations'])
  const { formatMessage } = useLocale()
  const userInfo = useUserInfo()
  const navigate = useNavigate()

  const [isConfirmModalVisible, setIsConfirmModalVisible] = useState(false)

  const {
    setIdentities,
    selectedScopes,
    setSelectedScopes,
    clearForm,
    setRequestedScopeNames,
  } = useDelegationForm()

  const [searchParams] = useSearchParams()

  useEffect(() => {
    return () => clearForm()
  }, [clearForm])

  useEffect(() => {
    const scopes = searchParams.get(DELEGATION_REQUEST_SCOPES_PARAM)
    if (scopes) {
      setRequestedScopeNames(scopes.split(',').filter(Boolean))
    }
  }, [searchParams, setRequestedScopeNames])

  const recipientMethods = useForm<{
    identities: Array<{ nationalId: string; name: string }>
  }>({
    mode: 'onChange',
    defaultValues: {
      identities: [{ nationalId: '', name: '' }],
    },
  })

  const detailsMethods = useForm<RequestDetailsFormData>({
    mode: 'onChange',
    defaultValues: {
      relationship: '',
      reason: '',
    },
  })

  const watchIdentities = recipientMethods.watch('identities')
  const grantor = watchIdentities[0]
  const grantorNationalId =
    grantor?.nationalId.length === 10 && grantor.name
      ? grantor.nationalId
      : undefined
  const requestGrantorType: GrantorType | undefined = grantorNationalId
    ? isCompany(grantorNationalId)
      ? 'company'
      : 'individual'
    : undefined

  const {
    data: eligibilityData,
    loading: eligibilityLoading,
    error: eligibilityError,
  } = useAuthDelegationRequestEligibilityQuery({
    variables: { toGranterNationalId: grantorNationalId },
    fetchPolicy: 'network-only',
  })
  const limitReason =
    eligibilityData?.authDelegationRequestEligibility.reason ?? undefined

  const prevGrantorTypeRef = useRef<'company' | 'individual' | undefined>(
    requestGrantorType,
  )
  useEffect(() => {
    if (!requestGrantorType) return
    const previous = prevGrantorTypeRef.current
    if (
      previous &&
      previous !== requestGrantorType &&
      selectedScopes.length > 0
    ) {
      if (
        window.confirm(formatMessage(m.requestChangeGranterTypeClearScopes))
      ) {
        setSelectedScopes([])
      }
    }
    prevGrantorTypeRef.current = requestGrantorType
  }, [
    requestGrantorType,
    selectedScopes.length,
    formatMessage,
    setSelectedScopes,
  ])

  useEffect(() => {
    const stored = takeDelegationRequestGrantor(userInfo)
    if (stored) {
      recipientMethods.setValue('identities', [stored], {
        shouldValidate: true,
      })
    }
  }, [recipientMethods, userInfo])

  const steps: FlowStep[] = [
    {
      id: 'request-granter',
      name: formatMessage(m.requestChooseGranterLabel),
      content: (
        <Box display="flex" flexDirection="column" rowGap={3}>
          {limitReason && (
            <AlertMessage
              type="warning"
              title={formatMessage(m.requestLimitTitle)}
              message={formatMessage(getRequestLimitMessage(limitReason))}
            />
          )}
          <AccessRecipients
            methods={recipientMethods}
            allowCompany
            singleRecipient
            title={m.requestChooseGranterTitle}
            nationalIdLabel={m.requestGranterNationalIdLabel}
            sameSsnMessage={m.requestSameSsnError}
          />
          <RequestDetails
            methods={detailsMethods}
            grantorType={requestGrantorType}
          />
        </Box>
      ),
      onContinue: () => {
        setIdentities(watchIdentities)
      },
      continueButtonDisabled:
        !recipientMethods.formState.isValid ||
        !detailsMethods.formState.isValid ||
        !grantorNationalId ||
        Boolean(limitReason) ||
        eligibilityLoading ||
        Boolean(eligibilityError),
      continueButtonLabel: formatMessage(m.requestChooseGranterButtonLabel),
      continueButtonIcon: 'arrowForward',
    },
    {
      id: 'request-scopes',
      name: formatMessage(m.choosePermissionsLabel),
      content: (
        <AccessScopes
          title={m.requestChooseScopesTitle}
          requestGrantorType={requestGrantorType}
        />
      ),
      continueButtonDisabled: selectedScopes.length === 0,
      continueButtonLabel: formatMessage(m.requestChooseScopesButtonLabel),
      continueButtonIcon: 'arrowForward',
    },
    {
      id: 'request-period',
      name: formatMessage(m.choosePeriodLabel),
      content: <AccessPeriod />,
      onContinue: () => {
        setIsConfirmModalVisible(true)
      },
      continueButtonLabel: formatMessage(m.requestDetailsButtonLabel),
      continueButtonIcon: 'checkmark',
    },
  ]

  return (
    <>
      <IntroHeader
        title={formatMessage(m.requestDelegationTitle)}
        intro={defineMessage(m.requestDelegationIntro)}
        marginBottom={4}
      />
      <div>
        <FlowStepper
          steps={steps}
          cancelButtonLabel={formatMessage(m.buttonCancel)}
          onCancel={() => {
            navigate(DelegationPaths.DelegationsNew)
          }}
          backButtonLabel={formatMessage(m.backButton)}
        />

        <RequestConfirmModal
          isVisible={isConfirmModalVisible}
          onClose={() => setIsConfirmModalVisible(false)}
          relationship={detailsMethods.getValues('relationship')}
          reason={detailsMethods.getValues('reason')}
          onSuccess={() => {
            toast.success(formatMessage(m.requestSuccess))
            navigate(DelegationPaths.DelegationRequestsList)
          }}
        />
      </div>
    </>
  )
}

export default RequestDelegation
