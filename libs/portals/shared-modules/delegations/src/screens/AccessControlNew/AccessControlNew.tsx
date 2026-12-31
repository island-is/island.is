import {
  AlertMessage,
  Box,
  Button,
  GridColumn,
  Icon,
  Input,
  SkeletonLoader,
  Text,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  IntroHeader,
  useGetServicePortalPageQuery,
} from '@island.is/portals/core'
import { useAuth, useUserInfo } from '@island.is/react-spa/bff'
import { isDefined, isCompany } from '@island.is/shared/utils'
import { useNavigate } from 'react-router-dom'
import { useLocation, useWindowSize } from 'react-use'
import { useMemo, useState } from 'react'
import groupBy from 'lodash/groupBy'
import {
  AuthDelegationsGroupedByIdentity,
  AuthDelegationType,
} from '@island.is/api/schema'
import {
  AuthDelegationsGroupedByIdentityOutgoingQuery,
  useAuthDelegationsGroupedByIdentityOutgoingQuery,
} from '../../components/delegations/outgoing/DelegationsGroupedByIdentityOutgoing.generated'
import { useAuthDelegationsGroupedByIdentityIncomingQuery } from '../../components/delegations/incoming/DelegationsGroupedByIdentityIncoming.generated'
import { useAuthDelegationRequestsIncomingQuery } from '../../components/delegationRequests/DelegationRequests.generated'
import { Features, useFeatureFlag } from '@island.is/react/feature-flags'
import { AuthDelegationRequestStatus } from '@island.is/api/schema'
import { m } from '../../lib/messages'
import { getScopeExpiry } from '../../lib/expiry'
import { DelegationPaths } from '../../lib/paths'
import { DelegationsTable } from '../../components/tables/DelegationsTable'
import {
  getGeneralMandateTableData,
  getLegalGuardianTableData,
  getProcuringHolderTableData,
} from '../../components/tables/getTableData'
import CustomDelegationsTable from '../../components/tables/CustomDelegationsTable'
import { FaqList, FaqListProps } from '@island.is/island-ui/contentful'
import * as styles from './AccessControlNew.css'
import { theme } from '@island.is/island-ui/theme'
import { Problem } from '@island.is/react-spa/shared'
import { renderHtml } from '@island.is/island-ui/contentful'

const filterDelegations = (
  searchValue: string,
  delegations?: AuthDelegationsGroupedByIdentityOutgoingQuery['authDelegationsGroupedByIdentityOutgoing'],
) => {
  if (!searchValue) {
    return delegations
  }
  return delegations?.filter((person) => {
    const searchValueLower = searchValue.toLowerCase()
    const name = person?.name?.toLowerCase()
    const nationalId = person?.nationalId?.toLowerCase()
    const normalizedSearch = searchValueLower.replace(/-/g, '')
    const normalizedNationalId = nationalId?.replace(/-/g, '')

    return (
      name?.includes(searchValueLower) ||
      normalizedNationalId?.includes(normalizedSearch)
    )
  })
}

const AccessControlNew = () => {
  useNamespaces(['sp.access-control-delegations'])

  const { formatMessage, lang = 'is' } = useLocale()
  const userInfo = useUserInfo()

  const navigate = useNavigate()
  const location = useLocation()
  const { switchUser } = useAuth()
  const [searchValue, setSearchValue] = useState('')

  const { width } = useWindowSize()
  const isMobile = width < theme.breakpoints.md

  const { data: contentfulQueryData } = useGetServicePortalPageQuery({
    variables: { input: { slug: 'umbod', lang } },
  })
  const contentfulData = contentfulQueryData?.getServicePortalPage
  const faqList =
    (isCompany(userInfo) && contentfulData?.faqListCompany) ||
    contentfulData?.faqList

  const { value: delegationRequestsEnabled } = useFeatureFlag(
    Features.isDelegationRequestsEnabled,
    false,
  )
  const { value: extensionEnabled } = useFeatureFlag(
    Features.isDelegationExtensionEnabled,
    false,
  )
  const { data: incomingRequestsData } = useAuthDelegationRequestsIncomingQuery(
    {
      skip: !delegationRequestsEnabled,
      fetchPolicy: 'cache-and-network',
      errorPolicy: 'all',
    },
  )
  const hasPendingRequests =
    delegationRequestsEnabled &&
    (incomingRequestsData?.authDelegationRequestsIncoming ?? []).some(
      (request) => request.status === AuthDelegationRequestStatus.pending,
    )

  // Outgoing
  const {
    data: outgoingData,
    loading: outgoingLoading,
    error: outgoingError,
  } = useAuthDelegationsGroupedByIdentityOutgoingQuery({
    variables: { lang, includeRecentlyExpired: extensionEnabled },
    fetchPolicy: 'cache-and-network',
    errorPolicy: 'all',
  })
  const outgoingDelegations =
    outgoingData?.authDelegationsGroupedByIdentityOutgoing

  const filteredOutgoingDelegations = useMemo(
    () => filterDelegations(searchValue, outgoingDelegations),
    [outgoingDelegations, searchValue],
  )

  const outgoingDelegationGroups = useMemo(() => {
    return groupBy(filteredOutgoingDelegations, 'type') as Record<
      AuthDelegationType,
      AuthDelegationsGroupedByIdentity[]
    >
  }, [filteredOutgoingDelegations])

  const outgoingCustomDelegations = outgoingDelegationGroups.Custom
  const outgoingGeneralMandateDelegations =
    outgoingDelegationGroups.GeneralMandate

  // Incoming
  const {
    data: incomingData,
    loading: incomingLoading,
    error: incomingError,
  } = useAuthDelegationsGroupedByIdentityIncomingQuery({
    variables: { lang, includeRecentlyExpired: extensionEnabled },
    fetchPolicy: 'cache-and-network',
    errorPolicy: 'all',
  })
  const incomingDelegations =
    incomingData?.authDelegationsGroupedByIdentityIncoming

  const filteredIncomingDelegations = useMemo(
    () => filterDelegations(searchValue, incomingDelegations),
    [incomingDelegations, searchValue],
  )

  const incomingDelegationGroups = useMemo(() => {
    return groupBy(filteredIncomingDelegations, 'type') as Record<
      AuthDelegationType,
      AuthDelegationsGroupedByIdentity[]
    >
  }, [filteredIncomingDelegations])

  const incomingCustomDelegations = incomingDelegationGroups.Custom

  const legalGuardianDelegations = useMemo(() => {
    const guardianMinor = incomingDelegationGroups.LegalGuardianMinor || []
    const guardian = incomingDelegationGroups.LegalGuardian || []
    const minorNationalIds = new Set(guardianMinor.map((d) => d.nationalId))
    // Filter out LegalGuardian entries for people who already appear as LegalGuardianMinor
    const filteredGuardian = guardian.filter(
      (d) => !minorNationalIds.has(d.nationalId),
    )
    return [...guardianMinor, ...filteredGuardian]
  }, [
    incomingDelegationGroups.LegalGuardian,
    incomingDelegationGroups.LegalGuardianMinor,
  ])

  const procuringHolderDelegations = incomingDelegationGroups.ProcurationHolder

  const incomingGeneralMandateDelegations =
    incomingDelegationGroups.GeneralMandate

  // Don't show incoming delegations when user is logged in on behalf of someone else
  const onlyOutgoingDelegations = isDefined(userInfo?.profile?.actor)

  const onSwitchUser = (nationalId: string) => {
    switchUser(nationalId, `${location.origin}/minarsidur`)
  }

  const loading = outgoingLoading || incomingLoading

  const expiringCount = [
    ...(outgoingDelegations ?? []),
    ...(onlyOutgoingDelegations ? [] : incomingDelegations ?? []),
  ].filter(
    (person) =>
      person.type === AuthDelegationType.Custom &&
      person.scopes.some(
        (scope) => getScopeExpiry(scope.validTo) === 'expiring',
      ),
  ).length

  return (
    <>
      <IntroHeader
        title={formatMessage(m.digitalDelegations)}
        intro={
          onlyOutgoingDelegations
            ? formatMessage(m.accessControlIntroOnlyOutgoing)
            : formatMessage(m.accessControlIntro)
        }
        marginBottom={[2, 2, 4]}
      >
        <GridColumn span={['8/8', '3/8']}>
          <Box
            display={'flex'}
            justifyContent={['flexStart', 'flexEnd']}
            paddingTop={[3, 6]}
          >
            <Button
              onClick={() =>
                navigate(
                  `${DelegationPaths.DelegationsGrantNew}${location.search}`,
                )
              }
              size="small"
            >
              {formatMessage(m.grantDelegation)}
            </Button>
          </Box>
        </GridColumn>
        <div className={styles.inputWrapper}>
          <Input
            name="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={formatMessage(m.searchAllPlaceholder)}
            size="xs"
            type="text"
            backgroundColor="blue"
            icon={{ name: 'search' }}
          />
        </div>
      </IntroHeader>

      {hasPendingRequests && (
        <Box marginBottom={[2, 2, 3]}>
          <AlertMessage
            type="info"
            title={formatMessage(m.requestsAlertTitle)}
            message={formatMessage(m.requestsAlertMessage)}
            action={
              <Button
                variant="text"
                icon="arrowForward"
                size="small"
                onClick={() => navigate(DelegationPaths.DelegationRequestsList)}
              >
                {formatMessage(m.requestsAlertLink)}
              </Button>
            }
          />
        </Box>
      )}

      {extensionEnabled && expiringCount > 0 && (
        <Box marginBottom={[2, 2, 3]}>
          <AlertMessage
            type="warning"
            title={formatMessage(m.expiringAlertTitle, {
              count: expiringCount,
            })}
            message={formatMessage(m.expiringAlertMessage)}
          />
        </Box>
      )}

      {/* Empty state */}
      {!incomingDelegations?.length &&
        !outgoingDelegations?.length &&
        !loading && (
          <div className={styles.problemContainer}>
            <Problem
              type="no_data"
              title={formatMessage(m.noDelegationsFound)}
              titleSize="h4"
              size="large"
              imgSrc="./assets/images/jobsGrid.svg"
              imgClassName={styles.problemImg}
              message={
                contentfulData?.emptyStateMessage?.document &&
                renderHtml(contentfulData.emptyStateMessage.document)
              }
            />
          </div>
        )}

      {outgoingLoading && <SkeletonLoader space={1} height={40} repeat={5} />}

      {!outgoingLoading &&
        outgoingDelegations &&
        outgoingDelegations.length > 0 && (
          <Box
            display="flex"
            columnGap={1}
            alignItems="center"
            marginBottom={4}
            paddingTop={2}
            borderBottomWidth="standard"
            borderColor="blue200"
            paddingBottom={2}
          >
            <Box
              borderRadius="large"
              background="blue100"
              padding={1}
              display="flex"
              alignItems="center"
            >
              <Icon size="small" color="blue400" type="outline" icon="person" />
              <Icon size="small" color="blue400" icon="arrowForward" />
            </Box>
            <Text variant={isMobile ? 'h3' : 'h4'}>
              {formatMessage(m.outgoingDelegationsHeader)}
            </Text>
          </Box>
        )}

      {/* Outgoing delegations */}
      {outgoingCustomDelegations && outgoingCustomDelegations.length > 0 && (
        <CustomDelegationsTable
          title={formatMessage(m.outgoingDelegationsTitle)}
          data={outgoingCustomDelegations}
          loading={outgoingLoading || false}
          error={outgoingError}
          direction="outgoing"
        />
      )}

      {/* Outgoing general mandate delegations table */}
      {outgoingGeneralMandateDelegations &&
        outgoingGeneralMandateDelegations.length > 0 && (
          <DelegationsTable
            title={formatMessage(m.delegationTypeGeneralMandateOutgoing)}
            data={getGeneralMandateTableData(
              outgoingGeneralMandateDelegations,
              formatMessage,
            )}
            loading={outgoingLoading || false}
            error={outgoingError}
          />
        )}

      {incomingLoading && !onlyOutgoingDelegations && (
        <Box paddingTop={1}>
          <SkeletonLoader space={1} height={40} repeat={5} />
        </Box>
      )}

      {!onlyOutgoingDelegations &&
        !incomingLoading &&
        incomingDelegations &&
        incomingDelegations.length > 0 && (
          <Box
            display="flex"
            columnGap={1}
            alignItems="center"
            marginBottom={4}
            paddingTop={4}
            borderBottomWidth="standard"
            borderColor="blue200"
            paddingBottom={2}
          >
            <Box
              borderRadius="large"
              background="purple100"
              padding={1}
              display="flex"
              alignItems="center"
            >
              <Icon
                size="small"
                color="purple400"
                type="outline"
                icon="person"
              />
              <Icon size="small" color="purple400" icon="arrowForward" />
            </Box>
            <Text variant={isMobile ? 'h3' : 'h4'}>
              {formatMessage(m.incomingDelegationsHeader)}
            </Text>
          </Box>
        )}

      {/* Legal guardian delegations table */}
      {!onlyOutgoingDelegations &&
        legalGuardianDelegations &&
        legalGuardianDelegations.length > 0 && (
          <DelegationsTable
            title={formatMessage(m.legalGuardianTableTitle)}
            data={getLegalGuardianTableData(
              legalGuardianDelegations,
              onSwitchUser,
              formatMessage,
            )}
            loading={incomingLoading || false}
            error={incomingError}
          />
        )}

      {/* Procuring holder delegations table */}
      {!onlyOutgoingDelegations &&
        procuringHolderDelegations &&
        procuringHolderDelegations.length > 0 && (
          <DelegationsTable
            title={formatMessage(m.procurationHolderTableTitle)}
            data={getProcuringHolderTableData(
              procuringHolderDelegations,
              onSwitchUser,
              formatMessage,
            )}
            loading={incomingLoading || false}
            error={incomingError}
          />
        )}

      {/* Incoming general mandate delegations table */}
      {!onlyOutgoingDelegations &&
        incomingGeneralMandateDelegations &&
        incomingGeneralMandateDelegations.length > 0 && (
          <DelegationsTable
            title={formatMessage(m.delegationTypeGeneralMandateIncoming)}
            data={getGeneralMandateTableData(
              incomingGeneralMandateDelegations,
              formatMessage,
              onSwitchUser,
            )}
            loading={incomingLoading || false}
            error={incomingError}
          />
        )}

      {/* Incoming custom delegations */}
      {!onlyOutgoingDelegations &&
        incomingCustomDelegations &&
        incomingCustomDelegations.length > 0 && (
          <CustomDelegationsTable
            title={formatMessage(m.incomingCustomDelegationsTitle)}
            data={incomingCustomDelegations}
            loading={incomingLoading || false}
            error={incomingError}
            direction="incoming"
          />
        )}

      {faqList && faqList.questions.length > 0 && (
        <Box paddingTop={8}>
          <FaqList {...(faqList as unknown as FaqListProps)} />
        </Box>
      )}
    </>
  )
}

export default AccessControlNew
