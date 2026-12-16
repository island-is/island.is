import { useEffect, useMemo, useState } from 'react'
import add from 'date-fns/add'
import format from 'date-fns/format'
import { useQuery } from '@apollo/client'

import {
  AlertMessage,
  Box,
  Button,
  Checkbox,
  DatePicker,
  Table as T,
  Tag,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Modal } from '@island.is/react/components'
import { m as coreMessages, formatNationalId } from '@island.is/portals/core'
import {
  AuthDelegationDirection,
  AuthDelegationRequestKind,
  AuthDelegationRequestStatus,
} from '@island.is/api/schema'

import { findProblemInApolloError } from '@island.is/shared/problem'
import { useUserInfo } from '@island.is/react-spa/bff'

import { m } from '../../lib/messages'
import { formatRelationship } from '../../lib/relationships'
import {
  canSelectScope,
  useSensitiveScopesAvailability,
} from '../../hooks/useCanGrantSensitiveScopes'
import {
  StepUpAuthentication,
  StepUpMethod,
  StepUpStart,
} from '../StepUpAuthentication/StepUpAuthentication'
import { useDelegationConfirmationStepUp } from '../StepUpAuthentication/useDelegationConfirmationStepUp'
import {
  AuthScopeCategoriesDocument,
  AuthScopeCategoriesQuery,
  AuthScopeTagsDocument,
  AuthScopeTagsQuery,
} from '../../screens/ServiceCategories/ServiceCategories.generated'
import {
  useApproveAuthDelegationRequestMutation,
  AuthDelegationRequestsIncomingDocument,
  AuthDelegationRequestsIncomingQuery,
} from '../delegationRequests/DelegationRequests.generated'
import { useAuthDelegationsGroupedByIdentityOutgoingQuery } from '../delegations/outgoing/DelegationsGroupedByIdentityOutgoing.generated'
import { ExtensionScopesTable } from '../extensions/ExtensionScopesTable'
import * as styles from './Modals.css'

type IncomingRequest =
  AuthDelegationRequestsIncomingQuery['authDelegationRequestsIncoming'][number]

const resolvedBadge: Partial<
  Record<AuthDelegationRequestStatus, typeof m.requestApprovedBadge>
> = {
  [AuthDelegationRequestStatus.approved]: m.requestApprovedBadge,
  [AuthDelegationRequestStatus.rejected]: m.requestRejectedBadge,
  [AuthDelegationRequestStatus.cancelled]: m.requestCancelledBadge,
  [AuthDelegationRequestStatus.expired]: m.requestExpiredBadge,
}

const isSameDay = (a?: Date | null, b?: Date | null) =>
  Boolean(a && b) && a?.toDateString() === b?.toDateString()

const defaultValidity = (request: IncomingRequest): Date => {
  const requested = request.scopes
    .map((scope) => (scope.validTo ? new Date(scope.validTo) : null))
    .filter((date): date is Date => date !== null)
  if (requested.length > 0) {
    return new Date(Math.max(...requested.map((date) => date.getTime())))
  }
  return add(new Date(), { years: 1 })
}

export const ReviewRequestModal = ({
  request,
  onClose,
  onReject,
  onCancel,
  onViewDelegation,
  readOnly = false,
  direction = 'incoming',
}: {
  request: IncomingRequest | null
  onClose: () => void
  onReject?: (request: IncomingRequest) => void
  onCancel?: (request: IncomingRequest) => void
  onViewDelegation?: (request: IncomingRequest) => void
  readOnly?: boolean
  direction?: 'incoming' | 'outgoing'
}) => {
  const { formatMessage, formatDateFns, lang } = useLocale()
  const formatBadgeDate = (date: string | Date) =>
    formatDateFns(date, 'd. MMMM yyyy')
  const userInfo = useUserInfo()
  const isOutgoing = direction === 'outgoing'
  const isGrantorReview = !readOnly && !isOutgoing

  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [validTo, setValidTo] = useState<Date | null>(null)
  const [scopeValidTo, setScopeValidTo] = useState<Record<string, Date>>({})
  const [stepUp, setStepUp] = useState<{
    confirmationId: string
    start: StepUpStart
  }>()
  const { check } = useDelegationConfirmationStepUp(stepUp?.confirmationId)
  const { canGrant: canGrantSensitiveScopes, reason: sensitiveUnavailable } =
    useSensitiveScopesAvailability()

  useEffect(() => {
    if (request) {
      setSelected(
        Object.fromEntries(
          request.scopes.map((s) => [
            s.scopeName,
            canSelectScope(s, canGrantSensitiveScopes),
          ]),
        ),
      )
      setValidTo(defaultValidity(request))
      setScopeValidTo(
        Object.fromEntries(
          request.scopes.map((s) => [
            s.scopeName,
            s.validTo ? new Date(s.validTo) : defaultValidity(request),
          ]),
        ),
      )
      setStepUp(undefined)
    }
  }, [request, canGrantSensitiveScopes])

  const [approveDelegationRequest, { loading: approveLoading, client }] =
    useApproveAuthDelegationRequestMutation({
      refetchQueries: [
        { query: AuthDelegationRequestsIncomingDocument },
        'AuthDelegationsGroupedByIdentityOutgoing',
      ],
    })
  const refetchIncoming = () =>
    client.refetchQueries({
      include: [
        AuthDelegationRequestsIncomingDocument,
        'AuthDelegationsGroupedByIdentityOutgoing',
      ],
    })

  const isExtension = request?.kind === AuthDelegationRequestKind.extension
  // An extension asks for a new end date per scope; a new delegation shares one.
  const validToFor = (scopeName: string) =>
    isExtension ? scopeValidTo[scopeName] ?? null : validTo

  const onApprove = async (request: IncomingRequest) => {
    const scopes = request.scopes
      .filter((scope) => isSelected(scope.scopeName))
      .map((scope) => ({
        name: scope.scopeName,
        validTo: validToFor(scope.scopeName),
      }))
    if (
      scopes.length === 0 ||
      scopes.some((scope): boolean => !scope.validTo)
    ) {
      toast.error(formatMessage(m.requestApproveError))
      return
    }

    try {
      const { data } = await approveDelegationRequest({
        variables: {
          input: {
            requestId: request.id,
            scopes: scopes.map((scope) => ({
              name: scope.name,
              validTo: scope.validTo as Date,
            })),
          },
        },
      })
      const [held] =
        data?.approveAuthDelegationRequest.pendingConfirmations ?? []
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
      toast.success(
        formatMessage(
          isExtension
            ? m.requestExtensionApproveSuccess
            : m.requestApproveSuccess,
        ),
      )
      onClose()
    } catch (error) {
      const status = findProblemInApolloError(error as never)?.status
      toast.error(
        formatMessage(
          status === 403 ? m.stepUpUnavailable : m.requestApproveError,
        ),
      )
    }
  }

  const onStepUpConfirmed = () => {
    toast.success(formatMessage(m.stepUpConfirmed))
    void refetchIncoming()
    onClose()
  }

  const { data: categoriesData, loading: categoriesLoading } =
    useQuery<AuthScopeCategoriesQuery>(AuthScopeCategoriesDocument, {
      variables: { lang, direction: AuthDelegationDirection.outgoing },
      skip: !isGrantorReview || !request,
    })
  const { data: tagsData, loading: tagsLoading } = useQuery<AuthScopeTagsQuery>(
    AuthScopeTagsDocument,
    {
      variables: { lang, direction: AuthDelegationDirection.outgoing },
      skip: !isGrantorReview || !request,
    },
  )

  const grantableScopeNames = useMemo(() => {
    const names = new Set<string>()
    for (const category of categoriesData?.authScopeCategories ?? []) {
      for (const scope of category.scopes) {
        names.add(scope.name)
      }
    }
    for (const tag of tagsData?.authScopeTags ?? []) {
      for (const scope of tag.scopes) {
        names.add(scope.name)
      }
    }
    return names
  }, [categoriesData, tagsData])

  const catalogLoading = categoriesLoading || tagsLoading
  const ungrantableScopes =
    request && isGrantorReview && !catalogLoading
      ? request.scopes.filter((s) => !grantableScopeNames.has(s.scopeName))
      : []
  const cannotGrant = ungrantableScopes.length > 0
  const isUngrantable = (scopeName: string) =>
    ungrantableScopes.some((s) => s.scopeName === scopeName)
  const isSelected = (scopeName: string) =>
    !!selected[scopeName] && !isUngrantable(scopeName)
  const hasSelection = request?.scopes.some((s) => isSelected(s.scopeName))
  // Same rule as the server: someone acting for the grantor can only decline what they could grant.
  const cannotReject = cannotGrant && Boolean(userInfo?.profile.actor)
  const { data: outgoingData } =
    useAuthDelegationsGroupedByIdentityOutgoingQuery({
      // Same variables as the overview, so both share one cached result.
      variables: { lang, includeRecentlyExpired: true },
      skip: !isGrantorReview || !request,
    })
  const alreadyGranted = (
    outgoingData?.authDelegationsGroupedByIdentityOutgoing ?? []
  )
    .filter((group) => group.nationalId === request?.to.nationalId)
    .flatMap((group) => group.scopes)
  // Same rule as the server: an already granted sensitive scope with the same date needs no step-up.
  const hasSensitiveScopeSelected =
    isGrantorReview &&
    !!request?.scopes.some(
      (s) =>
        s.requiresConfirmation &&
        isSelected(s.scopeName) &&
        !alreadyGranted.some(
          (granted) =>
            granted.name === s.scopeName &&
            isSameDay(
              granted.validTo ? new Date(granted.validTo) : null,
              validToFor(s.scopeName),
            ),
        ),
    )
  const hasUnavailableSensitiveScopes =
    isGrantorReview &&
    !canGrantSensitiveScopes &&
    !!sensitiveUnavailable &&
    !!request?.scopes.some((s) => s.requiresConfirmation)

  const title = isExtension
    ? m.requestExtensionReviewTitle
    : isOutgoing
    ? m.requestSentTitle
    : m.requestReviewTitle
  const isScopeDisabled = (scope: IncomingRequest['scopes'][number]) =>
    !canSelectScope(scope, canGrantSensitiveScopes) ||
    isUngrantable(scope.scopeName)
  const resolvedMessage = request && resolvedBadge[request.status]

  return (
    <Modal
      id="review-request-modal"
      label={formatMessage(title)}
      onClose={onClose}
      closeButtonLabel={formatMessage(m.closeModal)}
      isVisible={request !== null}
      eyebrow={formatMessage(coreMessages.digitalDelegations)}
    >
      {request && stepUp && (
        <Box
          display="flex"
          flexDirection="column"
          rowGap={2}
          paddingBottom={[3, 3, 6]}
        >
          <StepUpAuthentication
            key={stepUp.confirmationId}
            stepUp={stepUp.start}
            check={check}
            onConfirmed={onStepUpConfirmed}
            onRetry={() => onApprove(request)}
            retrying={approveLoading}
            context={formatMessage(m.stepUpContext)}
            onBack={onClose}
          />
        </Box>
      )}
      {request && !stepUp && (
        <>
          <Box
            display="flex"
            flexDirection="column"
            rowGap={[3, 3, 4]}
            marginTop={2}
          >
            <Box
              display="flex"
              justifyContent="spaceBetween"
              alignItems="flexStart"
              columnGap={2}
            >
              <Text variant="h2" as="h2">
                {formatMessage(title)}
              </Text>
              <Box
                flexShrink={0}
                display="flex"
                flexDirection="column"
                alignItems="flexEnd"
                rowGap={1}
              >
                {request.createdAt && (
                  <Tag variant="blue" outlined disabled>
                    {formatMessage(
                      isOutgoing ? m.requestSentBadge : m.requestReceivedBadge,
                      { date: formatBadgeDate(request.createdAt) },
                    )}
                  </Tag>
                )}
                {resolvedMessage && request.resolvedAt && (
                  <Tag variant="blue" outlined disabled>
                    {formatMessage(resolvedMessage, {
                      date: formatBadgeDate(request.resolvedAt),
                    })}
                  </Tag>
                )}
              </Box>
            </Box>

            {!readOnly && (
              <Text variant="default">
                {isExtension
                  ? formatMessage(m.requestExtensionReviewIntro, {
                      name: request.to.name,
                    })
                  : formatMessage(m.requestReviewIntro)}
              </Text>
            )}

            <Box display="flex" flexDirection="column" rowGap={2}>
              <Text variant="h5">
                {formatMessage(
                  isExtension
                    ? isOutgoing
                      ? m.delegationGrantor
                      : m.delegationHolder
                    : isOutgoing
                    ? m.requestAskingSectionTitle
                    : m.requestRequesterSectionTitle,
                )}
              </Text>
              <Box
                alignSelf="flexStart"
                borderColor="blue200"
                borderWidth="standard"
                borderRadius="large"
                paddingX={[3, 4]}
                paddingY={3}
                display="flex"
                flexDirection="column"
                rowGap={1}
              >
                <Text variant="h5" as="h3">
                  {(isOutgoing ? request.from : request.to).name}
                </Text>
                <Text variant="default" color="dark400">
                  {formatNationalId(
                    (isOutgoing ? request.from : request.to).nationalId,
                  )}
                </Text>
              </Box>
            </Box>

            {isExtension && (
              <Box display="flex" flexDirection="column" rowGap={[1, 1, 2]}>
                <Text variant="h5">{formatMessage(m.expiringScopesTitle)}</Text>
                <ExtensionScopesTable
                  readOnly={readOnly}
                  rows={request.scopes.map((scope) => ({
                    name: scope.scopeName,
                    displayName: scope.displayName ?? scope.scopeName,
                    domainDisplayName: scope.domainDisplayName,
                    organisationLogoUrl: scope.organisationLogoUrl,
                    description: scope.description,
                    validTo: scope.previousValidTo,
                    newValidTo: validToFor(scope.scopeName),
                    requiresConfirmation: scope.requiresConfirmation,
                    disabled: isScopeDisabled(scope),
                  }))}
                  selected={Object.fromEntries(
                    request.scopes.map((scope) => [
                      scope.scopeName,
                      isSelected(scope.scopeName),
                    ]),
                  )}
                  onToggle={(name) =>
                    setSelected((prev) => ({ ...prev, [name]: !prev[name] }))
                  }
                  onChangeNewValidTo={(name, date) =>
                    setScopeValidTo((prev) => ({ ...prev, [name]: date }))
                  }
                />
              </Box>
            )}

            {!isExtension && (
              <Box display="flex" flexDirection="column" rowGap={[1, 1, 2]}>
                <Text variant="h5">
                  {formatMessage(m.requestScopesSectionTitle)}
                </Text>
                <div className={styles.reviewScopesTable}>
                  <T.Table>
                    <T.Head>
                      <T.Row>
                        {!readOnly && (
                          <T.HeadData>
                            <Text variant="medium" fontWeight="semiBold">
                              {formatMessage(m.reviewScopeSelect)}
                            </Text>
                          </T.HeadData>
                        )}
                        <T.HeadData>
                          <Text variant="medium" fontWeight="semiBold">
                            {formatMessage(m.headerScopeName)}
                          </Text>
                        </T.HeadData>
                        <T.HeadData>
                          <Text variant="medium" fontWeight="semiBold">
                            {formatMessage(m.reviewScopeDescription)}
                          </Text>
                        </T.HeadData>
                        <T.HeadData>
                          <Text variant="medium" fontWeight="semiBold">
                            {formatMessage(m.reviewScopeType)}
                          </Text>
                        </T.HeadData>
                      </T.Row>
                    </T.Head>
                    <T.Body>
                      {request.scopes.map((scope) => {
                        const rowBox = isUngrantable(scope.scopeName)
                          ? ({ background: 'yellow200' } as const)
                          : undefined
                        return (
                          <T.Row key={scope.scopeName}>
                            {!readOnly && (
                              <T.Data box={rowBox}>
                                <Checkbox
                                  name={`select-${scope.scopeName}`}
                                  disabled={isScopeDisabled(scope)}
                                  checked={isSelected(scope.scopeName)}
                                  onChange={() =>
                                    setSelected((prev) => ({
                                      ...prev,
                                      [scope.scopeName]: !prev[scope.scopeName],
                                    }))
                                  }
                                />
                              </T.Data>
                            )}
                            <T.Data box={rowBox}>
                              <Box display="flex" flexDirection="column">
                                <Box
                                  display="flex"
                                  alignItems="center"
                                  columnGap={1}
                                >
                                  {scope.organisationLogoUrl && (
                                    <img
                                      src={scope.organisationLogoUrl}
                                      alt=""
                                      width={16}
                                      height={16}
                                    />
                                  )}
                                  <Text variant="small" color="dark400">
                                    {scope.domainDisplayName}
                                  </Text>
                                </Box>
                                <Text variant="medium">
                                  {scope.displayName ?? scope.scopeName}
                                </Text>
                              </Box>
                            </T.Data>
                            <T.Data box={rowBox}>
                              <Text variant="small" color="dark400">
                                {scope.description}
                              </Text>
                            </T.Data>
                            <T.Data box={rowBox}>
                              <Box
                                display="flex"
                                alignItems="center"
                                justifyContent="spaceBetween"
                                columnGap={2}
                              >
                                <Text variant="medium">
                                  {formatMessage(
                                    scope.allowsWrite
                                      ? m.accessTypeReadWrite
                                      : m.accessTypeRead,
                                  )}
                                </Text>
                                {scope.requiresConfirmation && (
                                  <Tag variant="red" disabled>
                                    {formatMessage(m.sensitiveScopeTag)}
                                  </Tag>
                                )}
                              </Box>
                            </T.Data>
                          </T.Row>
                        )
                      })}
                    </T.Body>
                  </T.Table>
                </div>
              </Box>
            )}

            {!isExtension && request.relationship && (
              <Box display="flex" flexDirection="column" rowGap={1}>
                <Text variant="h5">
                  {formatMessage(m.requestRelationshipHeader)}
                </Text>
                <div className={styles.reviewReasonBox}>
                  <Text variant="default">
                    {formatRelationship(formatMessage, request.relationship)}
                  </Text>
                </div>
              </Box>
            )}

            {(!isExtension || request.reason) && (
              <Box display="flex" flexDirection="column" rowGap={1}>
                <Text variant="h5">
                  {formatMessage(
                    isExtension
                      ? m.requestReasonHeader
                      : m.requestExplanationTitle,
                  )}
                </Text>
                <div className={styles.reviewReasonBox}>
                  <Text variant="default">{request.reason}</Text>
                </div>
              </Box>
            )}

            {!isExtension && (
              <Box
                display="flex"
                flexDirection="column"
                rowGap={1}
                width="half"
              >
                <Text variant="h5">{formatMessage(m.validityPeriod)}</Text>
                {readOnly ? (
                  <div className={styles.reviewReasonBox}>
                    <Text variant="default">
                      {validTo ? format(validTo, 'dd.MM.yyyy') : '-'}
                    </Text>
                  </div>
                ) : (
                  <DatePicker
                    name="review-valid-to"
                    locale="is"
                    minDate={new Date()}
                    placeholderText={formatMessage(m.validityPeriod)}
                    selected={validTo ?? undefined}
                    handleChange={(date) => setValidTo(date)}
                    size="sm"
                    backgroundColor="blue"
                    required
                  />
                )}
              </Box>
            )}
          </Box>

          {hasSensitiveScopeSelected && (
            <Box marginTop={3}>
              <AlertMessage
                type="warning"
                title={formatMessage(m.sensitiveScopesSelectedTitle)}
                message={formatMessage(m.confirmAccessSensitiveStepUpMessage)}
              />
            </Box>
          )}

          {hasUnavailableSensitiveScopes && (
            <Box marginTop={3}>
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

          {cannotGrant && (
            <Box marginTop={3}>
              <AlertMessage
                type="warning"
                title={formatMessage(m.requestCannotGrantTitle)}
                message={formatMessage(m.requestCannotGrantMessage, {
                  scopes: ungrantableScopes
                    .map((s) => s.displayName ?? s.scopeName)
                    .join(', '),
                })}
              />
            </Box>
          )}

          <Box position="sticky" bottom={0} background="white" paddingTop={4}>
            <Box
              display="flex"
              alignItems="center"
              justifyContent="spaceBetween"
              width="full"
              paddingBottom={[3, 3, 4]}
            >
              <Button size="small" variant="ghost" onClick={onClose}>
                {formatMessage(m.buttonCancel)}
              </Button>
              {readOnly ? (
                <>
                  {request.status === AuthDelegationRequestStatus.pending &&
                    onCancel && (
                      <Button
                        size="small"
                        variant="primary"
                        colorScheme="destructive"
                        onClick={() => onCancel(request)}
                      >
                        {formatMessage(m.requestCancelBeidniButton)}
                      </Button>
                    )}
                  {request.status === AuthDelegationRequestStatus.approved &&
                    request.resolvedDelegationId &&
                    onViewDelegation && (
                      <Button
                        size="small"
                        variant="primary"
                        icon="arrowForward"
                        onClick={() => onViewDelegation(request)}
                      >
                        {formatMessage(m.requestViewDelegation)}
                      </Button>
                    )}
                </>
              ) : (
                <Box display="flex" columnGap={2}>
                  <Button
                    size="small"
                    variant="primary"
                    colorScheme="destructive"
                    disabled={cannotReject || catalogLoading}
                    onClick={() => onReject?.(request)}
                  >
                    {formatMessage(m.requestRejectReviewButton)}
                  </Button>
                  <Button
                    size="small"
                    variant="primary"
                    icon="checkmark"
                    loading={approveLoading}
                    disabled={
                      !hasSelection ||
                      request.scopes.some(
                        (scope) =>
                          isSelected(scope.scopeName) &&
                          !validToFor(scope.scopeName),
                      ) ||
                      catalogLoading
                    }
                    onClick={() => onApprove(request)}
                  >
                    {formatMessage(
                      isExtension
                        ? m.extendDelegationButton
                        : m.requestConfirmReviewButton,
                    )}
                  </Button>
                </Box>
              )}
            </Box>
          </Box>
        </>
      )}
    </Modal>
  )
}
