import {
  Box,
  Button,
  Icon,
  Link,
  Stack,
  Table as T,
  Text,
  toast,
} from '@island.is/island-ui/core'
import format from 'date-fns/format'
import { AuthDelegationsGroupedByIdentityOutgoingQuery } from '../../components/delegations/outgoing/DelegationsGroupedByIdentityOutgoing.generated'
import { useLocale } from '@island.is/localization'
import { m } from '../../lib/messages'
import { m as coreMessages } from '@island.is/portals/core'

import { useEffect, useState } from 'react'
import { Reference, useApolloClient } from '@apollo/client'
import { ScopeSelection, useDelegationForm } from '../../context'
import { AuthDelegationScope, AuthDomain } from '@island.is/api/schema'
import { DeleteAccessModal } from '../modals/DeleteAccessModal'
import {
  Features,
  useFeatureFlag,
  useFeatureFlagClient,
} from '@island.is/react/feature-flags'
import { isExtendable } from '../../lib/expiry'
import { ScopeExpiryIndicator } from '../extensions/ExpiryTag'
import { ExtendDelegationModal } from '../extensions/ExtendDelegationModal'
import { RequestExtensionModal } from '../extensions/RequestExtensionModal'
import { usePatchAuthDelegationMutation } from '../../screens/EditAccess.tsx/EditAccess.generated'
import { useDeleteAuthDelegationScopesMutation } from './DeleteDelegationScopes.generated'
import * as styles from './Tables.css'

type PersonCentricDelegation =
  AuthDelegationsGroupedByIdentityOutgoingQuery['authDelegationsGroupedByIdentityOutgoing'][number]
type Scope = PersonCentricDelegation['scopes'][number]

export const CustomDelegationsPermissionsTable = ({
  data,
  direction,
  isMobile,
}: {
  data: PersonCentricDelegation
  direction: 'outgoing' | 'incoming'
  isMobile?: boolean
}) => {
  const { formatMessage } = useLocale()
  const client = useApolloClient()
  const scopes = data.scopes
  const featureFlagClient = useFeatureFlagClient()
  const [showThirdPartyUrl, setShowThirdPartyUrl] = useState(false)

  useEffect(() => {
    const checkFlag = async () => {
      const value = await featureFlagClient.getValue(
        Features.showThirdPartyUrlOptions,
        false,
      )
      setShowThirdPartyUrl(value)
    }
    checkFlag()
  }, [featureFlagClient])

  const [patchDelegation, { loading: patchLoading }] =
    usePatchAuthDelegationMutation()
  const [deleteDelegationScopes] = useDeleteAuthDelegationScopesMutation()

  const { setSelectedScopes, clearForm } = useDelegationForm()

  const [scopeToDelete, setScopeToDelete] = useState<Scope | null>(null)
  const [extending, setExtending] = useState(false)
  const { value: delegationRequestsEnabled } = useFeatureFlag(
    Features.isDelegationRequestsEnabled,
    false,
  )
  const { value: extensionEnabled } = useFeatureFlag(
    Features.isDelegationExtensionEnabled,
    false,
  )
  // The grantor extends directly; the holder has to ask, which is a delegation request.
  const onExtend =
    extensionEnabled && (direction === 'outgoing' || delegationRequestsEnabled)
      ? () => setExtending(true)
      : undefined

  const personCacheId = client.cache.identify({
    __typename: 'AuthDelegationsGroupedByIdentity',
    nationalId: data.nationalId,
    type: data.type,
    direction,
  })

  const handleDeleteScope = async (
    delegationId?: string,
    scopeName?: string,
  ) => {
    if (!delegationId || !scopeName) return
    const isLastScope = data.totalScopeCount <= 1
    const queryFieldName =
      direction === 'outgoing'
        ? 'authDelegationsGroupedByIdentityOutgoing'
        : 'authDelegationsGroupedByIdentityIncoming'

    const cacheUpdate = (
      cache: ReturnType<typeof useApolloClient>['cache'],
    ) => {
      if (isLastScope) {
        if (personCacheId) {
          cache.evict({ id: personCacheId })
          cache.gc()
        }
        cache.modify({
          fields: {
            [queryFieldName](
              existing: readonly Reference[] = [],
              { readField },
            ) {
              return existing.filter(
                (ref) =>
                  !(
                    readField('nationalId', ref) === data.nationalId &&
                    readField('type', ref) === data.type
                  ),
              )
            },
          },
        })
        return
      }

      cache.modify({
        id: personCacheId,
        fields: {
          scopes(existing: readonly Reference[], { readField }) {
            return existing.filter(
              (scopeRef) =>
                !(
                  readField('name', scopeRef) === scopeName &&
                  readField('delegationId', scopeRef) === delegationId
                ),
            )
          },
          totalScopeCount(existing: number) {
            return existing - 1
          },
        },
      })
    }

    try {
      if (direction === 'incoming') {
        await deleteDelegationScopes({
          variables: {
            input: {
              delegationId,
              scopeNames: [scopeName],
            },
          },
          update: cacheUpdate,
        })
      } else {
        await patchDelegation({
          variables: {
            input: {
              delegationId,
              deleteScopes: [scopeName],
            },
          },
          update: cacheUpdate,
        })
      }
    } catch {
      toast.error(formatMessage(coreMessages.somethingWrong))
    }
  }

  return (
    <>
      {isMobile ? (
        <MobileCustomDelegationsPermissionsTable
          scopes={scopes}
          subjectId={data.subjectId}
          direction={direction}
          setScopeToDelete={setScopeToDelete}
          setSelectedScopes={setSelectedScopes}
          showThirdPartyUrl={showThirdPartyUrl}
          onExtend={onExtend}
        />
      ) : (
        <DesktopCustomDelegationsPermissionsTable
          scopes={scopes}
          subjectId={data.subjectId}
          direction={direction}
          setScopeToDelete={setScopeToDelete}
          setSelectedScopes={setSelectedScopes}
          showThirdPartyUrl={showThirdPartyUrl}
          onExtend={onExtend}
        />
      )}
      <DeleteAccessModal
        onClose={() => {
          setScopeToDelete(null)
          // timeout to fix visual glitch
          setTimeout(clearForm, 300)
        }}
        isVisible={!!scopeToDelete}
        direction={direction}
        otherIdentity={{ name: data.name, nationalId: data.nationalId }}
        onDelete={() => {
          const delegationId = scopeToDelete?.delegationId ?? undefined
          const scopeName = scopeToDelete?.name ?? undefined
          setScopeToDelete(null)
          handleDeleteScope(delegationId, scopeName).then(() => {
            clearForm()
          })
        }}
        loading={patchLoading}
      />
      {direction === 'outgoing' ? (
        <ExtendDelegationModal
          person={extending ? data : null}
          onClose={() => setExtending(false)}
        />
      ) : (
        <RequestExtensionModal
          person={extending ? data : null}
          onClose={() => setExtending(false)}
        />
      )}
    </>
  )
}

const DesktopCustomDelegationsPermissionsTable = ({
  scopes,
  subjectId,
  direction,
  setScopeToDelete,
  setSelectedScopes,
  showThirdPartyUrl,
  onExtend,
}: {
  scopes: Scope[]
  subjectId: string | null | undefined
  direction: 'outgoing' | 'incoming'
  setScopeToDelete: (scope: Scope) => void
  setSelectedScopes: (scopes: ScopeSelection[]) => void
  showThirdPartyUrl: boolean
  onExtend?: () => void
}) => {
  const { formatMessage } = useLocale()
  const headerArray = [
    { value: formatMessage(m.headerDomain) },
    { value: formatMessage(m.headerScopeName) },
    { value: formatMessage(m.headerRegisteredDate) },
    { value: formatMessage(m.headerValidityPeriod) },
    // { value: 'Síðast notað' }, // TODO: Data not available yet
    ...(showThirdPartyUrl ? [{ value: '' }] : []),
    { value: '' }, // Delete
  ]

  return (
    <div className={styles.tableContainer}>
      <T.Table>
        <T.Head>
          <T.Row>
            {headerArray.map((item, i) => (
              <T.HeadData key={item.value + i} style={{ paddingInline: 16 }}>
                <Text variant="medium" fontWeight="semiBold">
                  {item.value}
                </Text>
              </T.HeadData>
            ))}
          </T.Row>
        </T.Head>
        <T.Body>
          {scopes?.map((scope) => {
            const hasThirdPartyLoginUrl = !!scope.apiScope?.thirdPartyLoginUrl
            const hasSubjectId = !!subjectId
            const thirdPartyLoginUrl =
              hasThirdPartyLoginUrl && hasSubjectId
                ? scope.apiScope?.thirdPartyLoginUrl?.replace(
                    '{{subjectId}}',
                    subjectId,
                  )
                : undefined
            return (
              <T.Row key={scope.id}>
                <T.Data style={{ paddingInline: 16, wordBreak: 'break-word' }}>
                  <Text variant="medium">{scope.domain?.displayName}</Text>
                </T.Data>
                <T.Data style={{ paddingInline: 16, wordBreak: 'break-word' }}>
                  <Text variant="medium">{scope.displayName}</Text>
                </T.Data>
                <T.Data style={{ paddingInline: 16 }}>
                  <Text variant="medium">
                    {scope.validFrom
                      ? format(new Date(scope.validFrom), 'dd.MM.yyyy')
                      : '-'}
                  </Text>
                </T.Data>
                <T.Data style={{ paddingInline: 16, maxWidth: 180 }}>
                  <Box display="flex" alignItems="center" columnGap={1}>
                    <Text variant="medium">
                      {scope.validTo
                        ? format(new Date(scope.validTo), 'dd.MM.yyyy')
                        : '-'}
                    </Text>
                    <ScopeExpiryIndicator validTo={scope.validTo} />
                  </Box>
                </T.Data>
                {showThirdPartyUrl && (
                  <T.Data style={{ paddingInline: 16 }}>
                    <Box display="flex" justifyContent="flexEnd">
                      <Box flexShrink={0}>
                        {direction === 'incoming' && thirdPartyLoginUrl && (
                          <Link
                            href={thirdPartyLoginUrl}
                            className={styles.link}
                          >
                            <Text
                              variant="small"
                              color="currentColor"
                              fontWeight="semiBold"
                            >
                              {formatMessage(m.switch)}
                            </Text>
                            <Icon icon="person" type="outline" size="small" />
                          </Link>
                        )}
                      </Box>
                    </Box>
                  </T.Data>
                )}
                <T.Data style={{ paddingInline: 16 }}>
                  <Box display="flex" justifyContent="flexEnd" columnGap={2}>
                    {onExtend && isExtendable(scope.validTo) && (
                      <Box flexShrink={0}>
                        <Button
                          variant="text"
                          icon="arrowForward"
                          size="small"
                          onClick={onExtend}
                        >
                          {formatMessage(
                            direction === 'outgoing'
                              ? m.extendDelegation
                              : m.requestExtension,
                          )}
                        </Button>
                      </Box>
                    )}
                    <Box flexShrink={0}>
                      <Button
                        variant="text"
                        icon="trash"
                        iconType="outline"
                        size="small"
                        colorScheme="destructive"
                        onClick={() => {
                          setScopeToDelete(scope as AuthDelegationScope)

                          setSelectedScopes([
                            {
                              name: scope.name,
                              displayName: scope.displayName,
                              description: scope.apiScope?.description,
                              domain: scope.domain as AuthDomain,
                              delegationId: scope.delegationId ?? undefined,
                              allowsWrite: scope.apiScope?.allowsWrite ?? false,
                              validTo: scope.validTo
                                ? new Date(scope.validTo)
                                : undefined,
                            },
                          ])
                        }}
                      >
                        {formatMessage(coreMessages.buttonDestroy)}
                      </Button>
                    </Box>
                  </Box>
                </T.Data>
              </T.Row>
            )
          })}
        </T.Body>
      </T.Table>
    </div>
  )
}

const MobileCustomDelegationsPermissionsTable = ({
  scopes,
  direction,
  setScopeToDelete,
  setSelectedScopes,
  subjectId,
  showThirdPartyUrl,
  onExtend,
}: {
  scopes: Scope[]
  direction: 'outgoing' | 'incoming'
  setScopeToDelete: (scope: Scope) => void
  setSelectedScopes: (scopes: ScopeSelection[]) => void
  subjectId: string | null | undefined
  showThirdPartyUrl: boolean
  onExtend?: () => void
}) => {
  const { formatMessage } = useLocale()
  const extendLabel = formatMessage(
    direction === 'outgoing' ? m.extendDelegation : m.requestExtension,
  )
  return (
    <Box>
      {scopes?.map((scope, idx) => {
        const hasThirdPartyLoginUrl = !!scope.apiScope?.thirdPartyLoginUrl
        const hasSubjectId = !!subjectId
        const thirdPartyLoginUrl =
          hasThirdPartyLoginUrl && hasSubjectId
            ? scope.apiScope?.thirdPartyLoginUrl?.replace(
                '{{subjectId}}',
                subjectId,
              )
            : undefined

        return (
          <Box
            key={scope.id}
            paddingX={1}
            paddingTop={2}
            paddingBottom={3}
            background={idx % 2 === 0 ? 'white' : 'transparent'}
          >
            <Box marginBottom={1}>
              <Text variant="h5">{scope.domain?.displayName}</Text>
            </Box>
            <Box>
              <Stack space={0}>
                <Box display="flex" flexDirection="row" alignItems="center">
                  <Box
                    width="half"
                    display="flex"
                    alignItems="center"
                    paddingY={1}
                  >
                    <Text fontWeight="semiBold" variant="medium">
                      {formatMessage(m.headerScopeName)}
                    </Text>
                  </Box>
                  <Box width="half">
                    <Text variant="medium">{scope.displayName}</Text>
                  </Box>
                </Box>
                <Box display="flex" flexDirection="row" alignItems="center">
                  <Box
                    width="half"
                    display="flex"
                    alignItems="center"
                    paddingY={1}
                  >
                    <Text fontWeight="semiBold" variant="medium">
                      {formatMessage(m.headerRegisteredDate)}
                    </Text>
                  </Box>
                  <Box width="half">
                    <Text variant="medium">
                      {scope.validFrom
                        ? format(new Date(scope.validFrom), 'dd.MM.yyyy')
                        : '-'}
                    </Text>
                  </Box>
                </Box>

                <Box display="flex" flexDirection="row" alignItems="center">
                  <Box
                    width="half"
                    display="flex"
                    alignItems="center"
                    paddingY={1}
                  >
                    <Text fontWeight="semiBold" variant="medium">
                      {formatMessage(m.headerValidityPeriod)}
                    </Text>
                  </Box>
                  <Box width="half">
                    <Box display="flex" alignItems="center" columnGap={1}>
                      <Text variant="medium">
                        {scope.validTo
                          ? format(new Date(scope.validTo), 'dd.MM.yyyy')
                          : '-'}
                      </Text>
                      <ScopeExpiryIndicator validTo={scope.validTo} />
                    </Box>
                  </Box>
                </Box>
                {showThirdPartyUrl &&
                  direction === 'incoming' &&
                  thirdPartyLoginUrl && (
                    <Box>
                      <Link
                        href={thirdPartyLoginUrl}
                        className={styles.linkMobile}
                      >
                        <Text
                          variant="medium"
                          color="currentColor"
                          fontWeight="semiBold"
                        >
                          {formatMessage(m.switch)}
                        </Text>
                        <Icon icon="person" type="outline" size="small" />
                      </Link>
                    </Box>
                  )}
                <Box display="flex" paddingTop={2} columnGap={1}>
                  {onExtend && isExtendable(scope.validTo) && (
                    <Button
                      variant="ghost"
                      icon="arrowForward"
                      size="small"
                      fluid
                      onClick={onExtend}
                    >
                      {extendLabel}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    icon="trash"
                    iconType="outline"
                    size="small"
                    colorScheme="destructive"
                    fluid
                    onClick={() => {
                      setScopeToDelete(scope as AuthDelegationScope)
                      setSelectedScopes([
                        {
                          name: scope.name,
                          displayName: scope.displayName,
                          description: scope.apiScope?.description,
                          domain: scope.domain as AuthDomain,
                          delegationId: scope.delegationId ?? undefined,
                          allowsWrite: scope.apiScope?.allowsWrite ?? false,
                          validTo: scope.validTo
                            ? new Date(scope.validTo)
                            : undefined,
                        },
                      ])
                    }}
                  >
                    {formatMessage(coreMessages.buttonDestroy)}
                  </Button>
                </Box>
              </Stack>
            </Box>
          </Box>
        )
      })}
    </Box>
  )
}
