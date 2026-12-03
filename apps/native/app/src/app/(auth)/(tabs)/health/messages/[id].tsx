import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTheme } from 'styled-components/native'
import { gql, useApolloClient } from '@apollo/client'
import { useIntl } from 'react-intl'
import {
  FlatList,
  Image,
  ListRenderItemInfo,
  Platform,
  Pressable,
  RefreshControl,
  View,
} from 'react-native'
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
  usePathname,
} from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { StackScreen } from '@/components/stack-screen'
import { ButtonDrawer } from '@/components/button-drawer'
import { OfflineIcon } from '@/components/offline/offline-icon'
import {
  GetHealthConversationQuery,
  HealthDirectorateHealthConversationDirection,
  HealthDirectorateHealthConversationReplyBlockedReason,
  useArchiveHealthConversationMutation,
  useGetHealthConversationQuery,
  useMarkHealthConversationAsReadMutation,
  useStarHealthConversationMutation,
  useUnarchiveHealthConversationMutation,
  useUnstarHealthConversationMutation,
} from '@/graphql/types/schema'
import { useAuthStore } from '@/stores/auth-store'
import { uiStore } from '@/stores/ui-store'
import { useBrowser } from '@/hooks/use-browser'
import { useMyPagesLinks } from '@/lib/my-pages-links'
import {
  Alert,
  Button,
  GeneralCardSkeleton,
  ListItemSkeleton,
  StatusMessage,
  StatusMessageTemplate,
  theme,
} from '@/ui'
import { isAndroid } from '@/utils/devices'
import { createSkeletonArr } from '@/utils/create-skeleton-arr'
import { downloadHealthAttachment } from '@/utils/download-health-attachment'
import { HealthConversationMessageContent } from '@/components/health-conversation-message-content'
import { DocumentListItem } from '@/components/document-list-item'
import { toast } from '@/components/toast'

type ConversationMessage = NonNullable<
  GetHealthConversationQuery['healthDirectorateHealthConversation']
>['messages'][number]

type FlatListItem = ConversationMessage | { __typename: 'Skeleton'; id: string }

// Hermes ships no Intl.PluralRules and the app has no polyfill for it, so ICU
// `plural` syntax silently falls back to the raw pattern. Pick the form by
// hand instead: Icelandic takes the singular for numbers ending in 1 except
// 11 (1, 21, 31 ...), English only for exactly 1.
const isSingularDayCount = (days: number, locale: string): boolean => {
  if (locale.startsWith('is')) {
    return days % 10 === 1 && days % 100 !== 11
  }
  return days === 1
}

// The list and detail queries normalize to separate cache entries, so the list's
// title survives a failed detail fetch. Read it to fall back on for the header.
const CONVERSATION_TITLE_FRAGMENT = gql`
  fragment HealthConversationTitle on HealthDirectorateHealthConversation {
    title
  }
`

// Maps a reply-blocked reason to its explanatory message.
const replyBlockedMessageId = (
  reason?: HealthDirectorateHealthConversationReplyBlockedReason | null,
): string => {
  switch (reason) {
    case HealthDirectorateHealthConversationReplyBlockedReason.OutsideMessagingWindow:
      return 'health.messages.replyBlocked.outsideWindow'
    case HealthDirectorateHealthConversationReplyBlockedReason.ReplyWindowExpired:
      return 'health.messages.replyBlocked.windowExpired'
    case HealthDirectorateHealthConversationReplyBlockedReason.AwaitingStaffReply:
      return 'health.messages.replyBlocked.awaitingStaff'
    case HealthDirectorateHealthConversationReplyBlockedReason.RepliesDisabled:
      return 'health.messages.replyBlocked.repliesDisabled'
    case HealthDirectorateHealthConversationReplyBlockedReason.AwaitingAcknowledgement:
      return 'health.messages.replyBlocked.awaitingAcknowledgement'
    default:
      return 'health.messages.replyBlocked.default'
  }
}

export default function HealthMessageDetailScreen() {
  const { tokens } = useTheme()
  const { id, justCreated } = useLocalSearchParams<{
    id: string
    justCreated?: string
  }>()
  const intl = useIntl()
  const insets = useSafeAreaInsets()
  const client = useApolloClient()
  const myPagesLinks = useMyPagesLinks()
  const userName = useAuthStore((s) => s.userInfo?.name)
  const [refetching, setRefetching] = useState(false)
  // Also re-exported in the notifications modal, so compose has to be pushed
  // onto whichever stack we are in.
  const pathname = usePathname()
  const inNotificationsSheet = pathname.startsWith('/notifications/')
  const composeHref = inNotificationsSheet
    ? '/notifications/message/new'
    : '/health/messages/new'
  // Only the sheet clears the Android nav bar; in the tabs the tab bar does.
  const androidSheetInset =
    isAndroid && inNotificationsSheet ? insets.bottom : 0

  const res = useGetHealthConversationQuery({
    variables: { id },
    notifyOnNetworkStatusChange: true,
  })
  const { refetch } = res

  const loadingTimeout = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Clear the pending spinner-delay timeout on unmount so it can't fire
  // setRefetching after the screen is gone.
  useEffect(() => {
    return () => {
      if (loadingTimeout.current) {
        clearTimeout(loadingTimeout.current)
      }
    }
  }, [])
  // Refetch the conversation, keeping the refresh spinner visible a moment after
  // the (often instant) refetch resolves so it feels real — matches the inbox.
  const refreshConversation = useCallback(async () => {
    try {
      if (loadingTimeout.current) {
        clearTimeout(loadingTimeout.current)
      }
      setRefetching(true)
      await refetch()
      loadingTimeout.current = setTimeout(() => {
        setRefetching(false)
      }, 1331)
    } catch {
      setRefetching(false)
    }
  }, [refetch])

  const { openBrowser } = useBrowser()
  // openBrowser is a fresh closure each render; read it through a ref so the
  // pay handler below stays stable.
  const openBrowserRef = useRef(openBrowser)
  openBrowserRef.current = openBrowser

  // Open My Pages to pay in the in-app browser. openBrowser resolves when the
  // browser is dismissed, so refetch right after — a completed payment comes
  // back as paid: true and the certificate becomes available.
  const handleCertificatePayPress = useCallback(async () => {
    await openBrowserRef.current(myPagesLinks.healthMessageDetail(id))
    // Show the same refresh spinner as pull-to-refresh while we re-fetch, so the
    // user gets feedback that the certificate is being updated after payment.
    await refreshConversation()
  }, [myPagesLinks, id, refreshConversation])

  const conversation = res.data?.healthDirectorateHealthConversation
  const messages = useMemo(() => conversation?.messages ?? [], [conversation])
  const isSkeleton = res.loading && !res.data
  // Only surface the error when we have nothing to show, so a cached
  // conversation still renders through a failed background refetch.
  const hasError = !!res.error && !conversation
  // A bad or stale id (e.g. a notification outliving the thread) is a successful
  // response carrying null, not a failure, so it needs its own branch.
  const notFound = !hasError && !isSkeleton && !!res.data && !conversation

  // Falls back to the title the list query cached, so the header still names the
  // message when the detail fetch fails instead of going blank.
  const cachedTitle = useMemo(() => {
    const cacheId = client.cache.identify({
      __typename: 'HealthDirectorateHealthConversation',
      id,
    })
    if (!cacheId) {
      return undefined
    }
    return (
      client.readFragment<{ title?: string | null }>({
        id: cacheId,
        fragment: CONVERSATION_TITLE_FRAGMENT,
      })?.title ?? undefined
    )
  }, [client, id])

  // An expired reply window is the one reason we can quantify, so name the
  // number of days when the server sends it. It is nullable, so fall back to
  // the generic wording rather than rendering a blank count.
  const replyWindowDays = conversation?.patientReplyWindowDays
  const replyBlockedMessage =
    conversation?.replyBlockedReason ===
      HealthDirectorateHealthConversationReplyBlockedReason.ReplyWindowExpired &&
    replyWindowDays != null
      ? intl.formatMessage(
          {
            id: isSingularDayCount(replyWindowDays, intl.locale)
              ? 'health.messages.replyBlocked.windowExpiredDay'
              : 'health.messages.replyBlocked.windowExpiredDays',
          },
          { days: replyWindowDays },
        )
      : intl.formatMessage({
          id: replyBlockedMessageId(conversation?.replyBlockedReason),
        })

  const [markAsRead] = useMarkHealthConversationAsReadMutation({
    // Fire-and-forget: the server state self-corrects on the next load.
    onError: () => undefined,
  })

  const [archiveConversation] = useArchiveHealthConversationMutation()
  const [unarchiveConversation] = useUnarchiveHealthConversationMutation()
  const [starConversation] = useStarHealthConversationMutation()
  const [unstarConversation] = useUnstarHealthConversationMutation()

  // Optimistic overrides so the header icon flips instantly on tap; fall back to
  // the server value until the user toggles. Reverted if the mutation fails.
  const [archivedOverride, setArchivedOverride] = useState<boolean | null>(null)
  const [starredOverride, setStarredOverride] = useState<boolean | null>(null)
  const isArchived = archivedOverride ?? conversation?.isArchived ?? false
  const isStarred = starredOverride ?? conversation?.isStarred ?? false

  // The list and detail queries normalize to separate cache entries, so keep
  // both in sync. Filtered-list membership is corrected by refetching
  // GetHealthConversations.
  const setConversationField = (
    field: 'isArchived' | 'isStarred' | 'isRead',
    value: boolean,
  ) => {
    for (const __typename of [
      'HealthDirectorateHealthConversation',
      'HealthDirectorateHealthConversationDetail',
    ] as const) {
      const cacheId = client.cache.identify({ __typename, id })
      if (cacheId) {
        client.cache.modify({ id: cacheId, fields: { [field]: () => value } })
      }
    }
  }

  const onToggleArchive = async () => {
    const archive = !isArchived
    setArchivedOverride(archive)
    try {
      const mutation = archive ? archiveConversation : unarchiveConversation
      await mutation({
        variables: { input: { id } },
        refetchQueries: ['GetHealthConversations'],
      })
      setConversationField('isArchived', archive)
      toast.success(
        intl.formatMessage({
          id: archive
            ? 'health.messages.archiveSuccess'
            : 'health.messages.unarchiveSuccess',
        }),
      )
    } catch {
      setArchivedOverride(!archive)
      toast.error(
        intl.formatMessage({
          id: archive
            ? 'health.messages.archiveError'
            : 'health.messages.unarchiveError',
        }),
      )
    }
  }

  const onToggleStar = async () => {
    const star = !isStarred
    setStarredOverride(star)
    try {
      const mutation = star ? starConversation : unstarConversation
      await mutation({
        variables: { input: { id } },
        refetchQueries: ['GetHealthConversations'],
      })
      setConversationField('isStarred', star)
      toast.success(
        intl.formatMessage({
          id: star
            ? 'health.messages.starSuccess'
            : 'health.messages.unstarSuccess',
        }),
      )
    } catch {
      setStarredOverride(!star)
      toast.error(
        intl.formatMessage({
          id: star
            ? 'health.messages.starError'
            : 'health.messages.unstarError',
        }),
      )
    }
  }

  // Once the thread has rendered the user has seen it, so clear the unread
  // state on the cache entries right away — rather than waiting for the mutation.
  useEffect(() => {
    if (conversation?.isRead === false) {
      setConversationField('isRead', true)
      markAsRead({ variables: { input: { id } } })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation?.id])

  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<
    string | null
  >(null)

  const handleAttachmentPress = useCallback(
    async (attachment: { id: string; fileName: string; url: string }) => {
      setDownloadingAttachmentId(attachment.id)
      try {
        await downloadHealthAttachment({
          url: attachment.url,
          fileName: attachment.fileName,
        })
      } catch (error) {
        console.error('Failed to download health attachment', error)
        toast.error(
          intl.formatMessage({ id: 'health.messages.attachmentError' }),
          { duration: 5000 },
        )
      } finally {
        setDownloadingAttachmentId(null)
      }
    },
    [intl],
  )

  // Hide the tab bar while viewing a conversation (matches the inbox
  // communications screen).
  useFocusEffect(
    useCallback(() => {
      uiStore.setState({ tabsHidden: true })
      return () => {
        uiStore.setState({ tabsHidden: false })
      }
    }, []),
  )

  const keyExtractor = useCallback(
    (item: FlatListItem, index: number) => item.id ?? `message-${index}`,
    [],
  )

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<FlatListItem>) => {
      if (item.__typename === 'Skeleton') {
        return <ListItemSkeleton key={item.id} showDate={false} />
      }

      // The patient's own name isn't returned in the message entries (only
      // STAFF senders carry `senderGroupName`), so fall back to the profile
      // name for patient messages — matching the web (my-pages) behaviour.
      const isPatient =
        item.direction === HealthDirectorateHealthConversationDirection.Patient
      const senderName = isPatient
        ? userName ?? ''
        : conversation?.organization?.name ??
          item.senderGroupName ??
          conversation?.lastSenderGroupName ??
          ''

      // The certificate attached to this message needs paying before it can be
      // accessed. The app can't take the payment natively, so — matching the
      // compose flow's certificate notice — we point the user to My Pages.
      // No certificateId means there is nothing to pay for yet, so offer no
      // pay affordance — as my-pages' CertificateAction does.
      const isUnpaidCertificate =
        !!item.certificateId && !!item.requiresPayment && !item.paid
      // The download service refuses attachments with 402 while the certificate
      // is unpaid, so withhold them all, like my-pages.
      const attachmentsLocked = !!item.requiresPayment && !item.paid
      const certificatePaymentMessage =
        item.amountIsk != null
          ? intl.formatMessage(
              { id: 'health.messages.certificatePayment.text' },
              { amount: `${intl.formatNumber(item.amountIsk)} kr.` },
            )
          : intl.formatMessage({
              id: 'health.messages.certificatePayment.textNoAmount',
            })

      const sentAt = new Date(item.messageSentAt)
      const dateTime = item.messageSentAt
        ? `${intl.formatDate(sentAt, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })} - ${intl.formatTime(sentAt, {
            hour: '2-digit',
            minute: '2-digit',
          })}`
        : undefined

      return (
        <DocumentListItem
          key={item.id}
          isOpen={index === messages.length - 1}
          closeable={messages.length > 1}
          sender={senderName}
          logoUrl={
            isPatient ? undefined : conversation?.organization?.logoUrl ?? null
          }
          title={senderName}
          bodyContent={
            item.content || isUnpaidCertificate ? (
              <View style={{ rowGap: theme.spacing[2] }}>
                {item.content ? (
                  <HealthConversationMessageContent content={item.content} />
                ) : null}
                {isUnpaidCertificate ? (
                  <StatusMessageTemplate
                    variant="info"
                    showIcon
                    title={intl.formatMessage({
                      id: 'health.messages.certificatePayment.title',
                    })}
                    message={certificatePaymentMessage}
                    detailLink={{
                      text: intl.formatMessage({
                        id: 'health.messages.certificatePayment.link',
                      }),
                      url: myPagesLinks.healthMessageDetail(id),
                      onPress: handleCertificatePayPress,
                    }}
                  />
                ) : null}
              </View>
            ) : undefined
          }
          date={dateTime}
          hasTopBorder={index !== 0}
          attachments={(attachmentsLocked ? [] : item.attachments).map(
            (attachment) => ({
              id: attachment.id,
              label: attachment.fileName,
              loading: downloadingAttachmentId === attachment.id,
              onPress: () =>
                handleAttachmentPress({
                  id: attachment.id,
                  fileName: attachment.fileName,
                  url: attachment.downloadServiceURL,
                }),
            }),
          )}
        />
      )
    },
    [
      messages.length,
      intl,
      userName,
      id,
      myPagesLinks,
      handleCertificatePayPress,
      conversation?.lastSenderGroupName,
      conversation?.organization?.name,
      conversation?.organization?.logoUrl,
      downloadingAttachmentId,
      handleAttachmentPress,
    ],
  )

  const data = useMemo(
    () => (isSkeleton ? createSkeletonArr(8) : messages),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSkeleton, res.data],
  ) as FlatListItem[]

  return (
    <>
      <StackScreen
        networkStatus={res.networkStatus}
        options={{
          title: conversation?.title ?? cachedTitle ?? '',
          // Android centers a long title over the back arrow; left-align there
          // so it truncates next to it instead. iOS reserves the button space.
          headerTitleAlign: Platform.OS === 'android' ? 'left' : 'center',
          headerRight: conversation
            ? () => (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  {/* Custom headerRight opts out of the native items API, so the
                      loading/offline indicator is rendered here instead. */}
                  <OfflineIcon networkStatus={res.networkStatus} plain />
                  <Pressable onPress={onToggleArchive} hitSlop={8}>
                    <Image
                      source={
                        isArchived
                          ? require('@/assets/icons/tray-filled.png')
                          : require('@/assets/icons/tray.png')
                      }
                      style={{
                        width: 24,
                        height: 24,
                        tintColor: tokens.interactive.foreground.primary,
                        marginHorizontal: 8,
                      }}
                    />
                  </Pressable>
                  <Pressable onPress={onToggleStar} hitSlop={8}>
                    <Image
                      source={
                        isStarred
                          ? require('@/assets/icons/star-filled.png')
                          : require('@/assets/icons/star.png')
                      }
                      style={{
                        width: 24,
                        height: 24,
                        tintColor: tokens.interactive.foreground.primary,
                        marginHorizontal: 8,
                      }}
                    />
                  </Pressable>
                </View>
              )
            : undefined,
        }}
      />
      <View style={{ flexDirection: 'column', flex: 1 }}>
        <FlatList
          keyExtractor={keyExtractor}
          initialNumToRender={50}
          data={data}
          renderItem={renderItem}
          style={{ flex: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refetching}
              onRefresh={refreshConversation}
            />
          }
          // No `flexGrow: 1`: it stretches the content past the visible area
          // by the header's content inset, so even one message scrolled.
          contentInsetAdjustmentBehavior="automatic"
          automaticallyAdjustContentInsets
          ListHeaderComponent={
            justCreated === 'true' && conversation ? (
              <View
                style={{
                  paddingHorizontal: theme.spacing[2],
                  paddingTop: theme.spacing[2],
                }}
              >
                <Alert
                  type="success"
                  title={intl.formatMessage({
                    id: 'health.messages.sentTitle',
                  })}
                  message={intl.formatMessage({
                    id: 'health.messages.sentText',
                  })}
                  hasBorder
                />
              </View>
            ) : null
          }
          ListEmptyComponent={
            hasError || notFound ? (
              <View
                style={{
                  paddingHorizontal: theme.spacing[2],
                  paddingTop: theme.spacing[3],
                }}
              >
                {hasError ? (
                  <StatusMessage
                    type="error"
                    error={res.error}
                    title={intl.formatMessage({ id: 'problem.error.title' })}
                    message={intl.formatMessage({
                      id: 'health.messages.errorMessage',
                    })}
                  />
                ) : (
                  <StatusMessage
                    type="no_data"
                    title={intl.formatMessage({ id: 'problem.noData.title' })}
                    message={intl.formatMessage({
                      id: 'health.messages.notFoundMessage',
                    })}
                  />
                )}
              </View>
            ) : null
          }
          // Just an end-of-thread gap — the reply drawer below is a flow
          // sibling, not an overlay, so it needs no space reserved here.
          ListFooterComponent={<View style={{ height: theme.spacing[3] }} />}
        />
        {isSkeleton || conversation ? (
          <ButtonDrawer>
            {/* Clears the home indicator; a device without one reports 0,
                so a minimum stands in. */}
            <View
              style={{
                paddingBottom:
                  (Platform.OS === 'ios'
                    ? Math.max(insets.bottom, theme.spacing[2])
                    : androidSheetInset) + theme.spacing[1],
              }}
            >
              {isSkeleton ? (
                // The card skeleton carries a bottom margin of its own, which
                // would leave the placeholder sitting higher than the button
                // or alert that replaces it.
                <GeneralCardSkeleton height={48} style={{ marginBottom: 0 }} />
              ) : conversation?.patientCanReply ? (
                <Button
                  title={intl.formatMessage({
                    id: 'health.messages.replyButton',
                  })}
                  isTransparent
                  isOutlined
                  iconPosition="start"
                  icon={require('@/assets/icons/reply.png')}
                  onPress={() =>
                    router.push({
                      pathname: composeHref,
                      params: {
                        conversationId: id,
                        recipientName:
                          conversation?.organization?.name ??
                          conversation?.lastSenderGroupName ??
                          '',
                        subject: conversation?.title ?? '',
                      },
                    })
                  }
                />
              ) : (
                <Alert
                  type="info"
                  size="small"
                  message={replyBlockedMessage}
                  hasBorder
                />
              )}
            </View>
          </ButtonDrawer>
        ) : null}
      </View>
    </>
  )
}
