import React from 'react'
import { useIntl } from 'react-intl'
import { Alert, SafeAreaView, ScrollView } from 'react-native'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import styled from 'styled-components/native'
import trashIcon from '@/assets/icons/trash.png'

import { Button, token, Typography } from '@/ui'
import { useDeleteMedicineDelegationMutation } from '@/graphql/types/schema'
import { toast, ToastHost } from '@/components/toast'
import { StackScreen } from '../../../../../../components/stack-screen'

const Host = styled.View`
  flex: 1;
`

const Content = styled(ScrollView)`
  flex: 1;
  margin-horizontal: ${({ theme }) => theme.spacing[2]}px;
  padding-bottom: ${({ theme }) => theme.spacing[4]}px;
`

const Title = styled(Typography)`
  margin-top: ${({ theme }) => theme.spacing[1]}px;
  margin-bottom: ${({ theme }) => theme.spacing[2]}px;
`

const Row = styled.View`
  border-bottom-width: 1px;
  border-color: ${token((t) => t.border.primary)};
  padding-bottom: ${({ theme }) => theme.spacing.p1}px;
  padding-top: ${({ theme }) => theme.spacing.p1}px;
`

const RowContent = styled.View`
  gap: ${({ theme }) => theme.spacing.smallGutter}px;
  margin-vertical: ${({ theme }) => theme.spacing.p4}px;
`

export default function MedicineDelegationDetailScreen() {
  const params = useLocalSearchParams<{
    id: string
    name?: string
    nationalId?: string
    isActive?: string
    status?: string
    lookup?: string
    dateFrom?: string
    dateTo?: string
  }>()

  const delegation = {
    cacheId: params.id,
    name: params.name ?? null,
    nationalId: params.nationalId ?? null,
    isActive: params.isActive === 'true',
    status: params.status ?? null,
    lookup: params.lookup === 'true',
    dates: {
      from: params.dateFrom ?? null,
      to: params.dateTo ?? null,
    },
  }

  const intl = useIntl()

  const close = () => router.back()

  const showRevokeError = () =>
    toast.error(
      intl.formatMessage({
        id: 'health.medicineDelegation.detail.revokeError',
      }),
      { duration: 5000 },
    )

  const [
    revokeMedicineDelegation,
    { loading: loadingRevokeMedicineDelegation },
  ] = useDeleteMedicineDelegationMutation({
    refetchQueries: ['GetMedicineDelegations'],
    onCompleted: (response) => {
      if (response.healthDirectorateMedicineDelegationDelete.success) {
        close()
      } else {
        showRevokeError()
      }
    },
    onError: () => showRevokeError(),
  })

  const revoke = () => {
    if (
      !delegation?.nationalId ||
      !delegation?.dates?.from ||
      !delegation?.dates?.to
    ) {
      return
    }

    revokeMedicineDelegation({
      variables: {
        input: {
          nationalId: delegation.nationalId,
          lookup: delegation.lookup,
          from: delegation.dates.from,
          to: delegation.dates.to,
        },
      },
    })
  }

  const confirmRevoke = () => {
    Alert.alert(
      intl.formatMessage({
        id: 'health.medicineDelegation.detail.revokePromptTitle',
      }),
      '',
      [
        {
          text: intl.formatMessage({
            id: 'health.medicineDelegation.detail.revokePromptCancel',
          }),
          style: 'cancel',
        },
        {
          text: intl.formatMessage({
            id: 'health.medicineDelegation.detail.revokePromptConfirm',
          }),
          style: 'destructive',
          onPress: revoke,
        },
      ],
    )
  }

  const validFrom = delegation?.dates?.from
    ? new Date(delegation.dates.from)
    : undefined
  const validTo = delegation?.dates?.to
    ? new Date(delegation.dates.to)
    : undefined

  const data = [
    {
      label: intl.formatMessage({
        id: 'health.medicineDelegation.detail.issuerLabel',
      }),
      value: intl.formatMessage({
        id: 'health.medicineDelegation.detail.issuerValue',
      }),
    },

    {
      label: intl.formatMessage({
        id: 'health.medicineDelegation.detail.status',
      }),
      value: intl.formatMessage({
        id: delegation?.isActive
          ? 'health.medicineDelegation.detail.statusActive'
          : // A permit that has not taken effect yet is not inactive.
          delegation?.status === 'awaitingApproval'
          ? 'health.medicineDelegation.detail.statusAwaitingApproval'
          : 'health.medicineDelegation.detail.statusInactive',
      }),
    },
    {
      label: intl.formatMessage({
        id: 'health.medicineDelegation.detail.validity',
      }),
      value:
        validFrom && validTo
          ? `${intl.formatDate(validFrom)} - ${intl.formatDate(validTo)}`
          : '—',
    },
    {
      label: intl.formatMessage({
        id: 'health.medicineDelegation.detail.validFor',
      }),
      value: delegation?.lookup
        ? intl.formatMessage({
            id: 'health.medicineDelegation.detail.validForPickupAndLookup',
          })
        : intl.formatMessage({
            id: 'health.medicineDelegation.detail.validForPickup',
          }),
    },
  ]

  return (
    <Host>
      <Content>
        <StackScreen options={{ title: '' }} closeable />
        <Title variant="heading3">
          {delegation?.name ??
            intl.formatMessage({
              id: 'health.medicineDelegation.screenTitle',
            })}
        </Title>
        <Button
          loading={loadingRevokeMedicineDelegation}
          title={intl.formatMessage({
            id: 'health.medicineDelegation.detail.revoke',
          })}
          onPress={confirmRevoke}
          isUtilityButton
          isOutlined
          icon={trashIcon}
          style={{ alignSelf: 'flex-start' }}
          disabled={loadingRevokeMedicineDelegation}
        />

        {data.map((item) => (
          <Row key={item.label}>
            <RowContent>
              <Typography variant="body3" style={{ marginBottom: 4 }}>
                {item.label}
              </Typography>
              <Typography variant="heading5">{item.value}</Typography>
            </RowContent>
          </Row>
        ))}
      </Content>
      <ToastHost ignoreTabBar />
    </Host>
  )
}
