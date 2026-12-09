import {
  Badge,
  CheckboxCard,
  ExpandableCard,
  ListItemSkeleton,
  SearchBar,
  SectionHeader,
  StatusMessage,
  TableViewCell,
  TableViewGroup,
  Typography,
} from '@/ui'
import { useMemo, useState } from 'react'
import { FormattedMessage, useIntl } from 'react-intl'
import {
  Alert as RNAlert,
  FlatList,
  Platform,
  Switch,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from 'styled-components/native'
import chevronDown from '@/assets/icons/chevron-down.png'
import { useFeatureFlag } from '@/components/providers/feature-flag-provider'
import {
  GetNotificationSettingsQuery,
  useGetNotificationSettingsQuery,
  useGetProfileQuery,
  useUpdateNotificationCategorySettingsMutation,
  useUpdateProfileMutation,
} from '@/graphql/types/schema'
import { useLocale } from '@/hooks/use-locale'
import { isSingularCount } from '@/utils/is-singular-count'

type SenderSetting = NonNullable<
  GetNotificationSettingsQuery['userNotificationSettings']
>['senders'][number]
type CategorySetting = SenderSetting['categories'][number]

// Case- and accent-insensitive, so "kopa" matches "Kópavogsbær". þ, æ and ð
// have no decomposition and still have to be typed as such.
const normalize = (text: string) =>
  text
    .toLocaleLowerCase('is')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

const showSettingsError = (intl: ReturnType<typeof useIntl>) =>
  RNAlert.alert(
    intl.formatMessage({
      id: 'settings.communication.newNotificationsErrorTitle',
    }),
    intl.formatMessage({
      id: 'settings.communication.newNotificationsErrorDescription',
    }),
  )

interface InstitutionCardProps {
  senderSetting: SenderSetting
  onCategoryChange: (
    sender: SenderSetting,
    category: CategorySetting,
    enabled: boolean,
  ) => void
}

const InstitutionCard = ({
  senderSetting,
  onCategoryChange,
}: InstitutionCardProps) => {
  const theme = useTheme()
  const intl = useIntl()
  const [open, setOpen] = useState(false)
  const title = senderSetting.sender?.title ?? ''
  const categories = senderSetting.categories
  const blockedCount = categories.filter((c) => c.blocked).length

  // No badge when nothing is blocked, a fixed label when everything is, and a
  // count in between. Singular/plural is picked by hand: Hermes has no
  // Intl.PluralRules, so ICU `plural` would render the raw pattern.
  const badgeTitle =
    blockedCount === 0
      ? null
      : blockedCount === categories.length
      ? intl.formatMessage({ id: 'notificationsCategories.senderBlocked' })
      : intl.formatMessage(
          {
            id: isSingularCount(blockedCount, intl.locale)
              ? 'notificationsCategories.blockedCountOne'
              : 'notificationsCategories.blockedCountOther',
          },
          { count: blockedCount },
        )

  return (
    <ExpandableCard
      title={title}
      message={title}
      icon={chevronDown}
      open={open}
      onPress={() => setOpen((o) => !o)}
      topRightValue={
        badgeTitle ? <Badge title={badgeTitle} variant="red" /> : null
      }
    >
      {/* Clip the banded rows to the card's rounded bottom corners */}
      <View
        style={{
          overflow: 'hidden',
          borderBottomLeftRadius: 8,
          borderBottomRightRadius: 8,
        }}
      >
        <TableViewGroup>
          {categories.map((category, i) => (
            <TableViewCell
              key={category.key}
              title=""
              border={false}
              style={{
                backgroundColor:
                  i % 2 === 0
                    ? theme.tokens.background.brandMinimal
                    : 'transparent',
              }}
            >
              {/* Own row layout so the switch is vertically centered with the text */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: theme.spacing[2],
                }}
              >
                <Typography weight="400" style={{ flex: 1 }}>
                  {category.label}
                </Typography>
                <Switch
                  value={!category.blocked}
                  onValueChange={(enabled) =>
                    onCategoryChange(senderSetting, category, enabled)
                  }
                  thumbColor={Platform.select({
                    android: theme.tokens.app.background.neutral,
                  })}
                  trackColor={{
                    false: theme.tokens.app.border.neutral,
                    true: theme.tokens.interactive.background.primary,
                  }}
                />
              </View>
            </TableViewCell>
          ))}
        </TableViewGroup>
      </View>
    </ExpandableCard>
  )
}

export default function NotificationCategoriesSettingsScreen() {
  const theme = useTheme()
  const intl = useIntl()
  const locale = useLocale()
  const { bottom } = useSafeAreaInsets()
  const [query, setQuery] = useState('')

  // The settings and notifications screens only link here when this is on.
  // null while flags are loading.
  const isEnabled = useFeatureFlag<boolean>(
    'isAppNotificationBlockedCategoriesEnabled',
    false,
    null,
  )

  const {
    data: settingsData,
    loading: settingsLoading,
    error: settingsError,
  } = useGetNotificationSettingsQuery({
    variables: { locale },
    skip: isEnabled !== true,
  })
  const [updateCategories] = useUpdateNotificationCategorySettingsMutation()

  const { data: profileData } = useGetProfileQuery({
    skip: isEnabled !== true,
  })
  const profile = profileData?.getUserProfile
  const [updateProfile] = useUpdateProfileMutation()

  // Same two flags the web portal checks before showing the actionable toggle.
  const actionableFlagA = useFeatureFlag(
    'isServicePortalOnlyActionablePriorityNotificationsEnabled',
    false,
  )
  const actionableFlagB = useFeatureFlag(
    'isOnlyActionablePriorityNotificationsEnabled',
    false,
  )
  const actionableAvailable = actionableFlagA && actionableFlagB
  const onlyActionable =
    actionableAvailable && !!profile?.onlyActionablePriorityNotifications

  const senders = useMemo(
    () =>
      (settingsData?.userNotificationSettings?.senders ?? []).filter((s) =>
        s.sender?.title?.trim(),
      ),
    [settingsData],
  )

  const normalizedQuery = normalize(query.trim())
  // Like the web portal: match on the institution or any of its categories,
  // and show the whole institution card when it matches.
  const filteredSenders = useMemo(
    () =>
      normalizedQuery
        ? senders.filter(
            (s) =>
              normalize(s.sender?.title ?? '').includes(normalizedQuery) ||
              s.categories.some((c) =>
                normalize(c.label).includes(normalizedQuery),
              ),
          )
        : senders,
    [senders, normalizedQuery],
  )

  const onCategoryChange = (
    sender: SenderSetting,
    category: CategorySetting,
    enabled: boolean,
  ) => {
    const senderId = sender.sender?.id
    if (!senderId) {
      return
    }
    const blocked = !enabled
    const allSenders = settingsData?.userNotificationSettings?.senders ?? []

    // Flip the one row in the cache right away; the switch snaps back if the
    // mutation fails.
    updateCategories({
      variables: {
        input: {
          categories: [{ senderId, category: category.category, blocked }],
        },
        locale,
      },
      optimisticResponse: {
        updateNotificationCategorySettings: {
          __typename: 'NotificationSettings',
          senders: allSenders.map((s) => ({
            ...s,
            categories: s.categories.map((c) =>
              c.key === category.key ? { ...c, blocked } : c,
            ),
          })),
        },
      },
    }).catch(() => showSettingsError(intl))
  }

  const onOnlyActionableChange = (checked: boolean) => {
    if (!profile) {
      return
    }
    updateProfile({
      variables: { input: { onlyActionablePriorityNotifications: checked } },
      optimisticResponse: {
        updateProfile: {
          __typename: 'UserProfile',
          nationalId: profile.nationalId,
          mobilePhoneNumber: profile.mobilePhoneNumber,
          locale: profile.locale,
          email: profile.email,
          documentNotifications: profile.documentNotifications,
          canNudge: profile.canNudge,
          smsNotifications: profile.smsNotifications,
          onlyActionablePriorityNotifications: checked,
        },
      },
    }).catch(() => showSettingsError(intl))
  }

  if (isEnabled === null) {
    return null
  }

  if (!isEnabled) {
    return (
      <View style={{ padding: theme.spacing[2] }}>
        <StatusMessage
          type="no_data"
          title={intl.formatMessage({
            id: 'notificationsCategories.unavailableTitle',
          })}
          message={intl.formatMessage({
            id: 'notificationsCategories.unavailableDescription',
          })}
        />
      </View>
    )
  }

  const header = (
    <View>
      <SectionHeader>
        <FormattedMessage
          id="notificationsCategories.title"
          defaultMessage="Stofnanir"
        />
      </SectionHeader>
      <Typography>
        <FormattedMessage
          id="notificationsCategories.description"
          defaultMessage="Veldu frá hvaða stofnun eða flokki þú vilt fá tilkynningar."
        />
      </Typography>
      <Typography>
        <FormattedMessage
          id="notificationsCategories.disclaimer"
          defaultMessage="Hér birtast aðeins stofnanir og flokkar sem þú hefur þegar fengið skilaboð frá."
        />
      </Typography>
      {actionableAvailable && (
        <View style={{ marginVertical: theme.spacing[4] }}>
          <CheckboxCard
            checked={onlyActionable}
            onPress={() => onOnlyActionableChange(!onlyActionable)}
          >
            <Typography variant="heading5">
              <FormattedMessage
                id="notificationsCategories.actionableOnlyTitle"
                defaultMessage="Aðeins viðbragðstilkynningar"
              />
            </Typography>
            <Typography>
              <FormattedMessage
                id="notificationsCategories.actionableOnlyDescription"
                defaultMessage="Aðeins tilkynningar sem krefjast viðbragðs frá þér, svo þú missir ekki af mikilvægum atriðum þótt þú viljir ekki fá allar tilkynningar."
              />
            </Typography>
          </CheckboxCard>
        </View>
      )}
      {!onlyActionable && (
        <View
          style={{
            flexDirection: 'row',
            marginBottom: theme.spacing[2],
            marginTop: actionableAvailable ? 0 : theme.spacing[4],
          }}
        >
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={intl.formatMessage({
              id: 'notificationsCategories.searchPlaceholder',
            })}
          />
        </View>
      )}
    </View>
  )

  return (
    <FlatList
      data={onlyActionable ? [] : filteredSenders}
      keyExtractor={(item, index) => item.sender?.id ?? String(index)}
      ListHeaderComponent={header}
      ListEmptyComponent={() => {
        if (onlyActionable) {
          return (
            <StatusMessage
              type="no_data"
              title={intl.formatMessage({
                id: 'notificationsCategories.actionableOnlyActiveTitle',
              })}
              message={intl.formatMessage({
                id: 'notificationsCategories.actionableOnlyActiveDescription',
              })}
            />
          )
        }
        if (settingsLoading) {
          return <ListItemSkeleton />
        }
        if (settingsError) {
          return <StatusMessage error={settingsError} />
        }
        if (senders.length > 0 && normalizedQuery) {
          return (
            <StatusMessage
              type="no_data"
              title={intl.formatMessage({
                id: 'notificationsCategories.noResultsTitle',
              })}
              message={intl.formatMessage({
                id: 'notificationsCategories.noResultsDescription',
              })}
            />
          )
        }
        return (
          <StatusMessage
            type="no_data"
            title={intl.formatMessage({
              id: 'notificationsCategories.emptyTitle',
            })}
            message={intl.formatMessage({
              id: 'notificationsCategories.emptyDescription',
            })}
          />
        )
      }}
      contentContainerStyle={{
        paddingHorizontal: theme.spacing[2],
        paddingBottom: bottom + theme.spacing[4],
      }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      renderItem={({ item }) => (
        <InstitutionCard
          senderSetting={item}
          onCategoryChange={onCategoryChange}
        />
      )}
    />
  )
}
