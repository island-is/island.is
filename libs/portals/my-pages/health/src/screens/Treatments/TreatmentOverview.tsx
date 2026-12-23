import {
  Box,
  GridColumn,
  GridRow,
  Inline,
  Tag,
  Text,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  CardLoader,
  formatDate,
  STAFRAEN_HEILSA_SLUG,
  InfoCard,
  IntroWrapper,
  LinkResolver,
  m,
} from '@island.is/portals/my-pages/core'
import { Features, useFeatureFlag } from '@island.is/react/feature-flags'
import { Problem } from '@island.is/react-spa/shared'
import { generatePath, useParams } from 'react-router-dom'
import { messages } from '../../lib/messages'
import { HealthPaths } from '../../lib/paths'
import { nextAppointmentsInput } from '../../utils/appointments'
import { useTreatmentScopedPaths } from '../../utils/useTreatmentScopedPaths'
import { useGetAppointmentsOverviewQuery } from '../HealthOverview/HealthOverview.generated'
import Appointments from '../HealthOverview/components/Appointments'
import TreatmentMessages from './components/TreatmentMessages'
import { useGetHealthTreatmentQuery } from './TreatmentOverview.generated'
import { useHealthPlausibleSwap } from '../../utils/useHealthPlausibleSwap'

type UseParams = {
  treatmentId: string
}

const TreatmentOverview = () => {
  useNamespaces('sp.health')
  useHealthPlausibleSwap()

  const { formatMessage } = useLocale()
  const { treatmentId } = useParams() as UseParams

  const { data, loading, error } = useGetHealthTreatmentQuery({
    fetchPolicy: 'cache-and-network',
    variables: { id: treatmentId },
  })

  const initialLoading = loading && !data

  const {
    data: appointmentsData,
    loading: appointmentsLoading,
    error: appointmentsError,
  } = useGetAppointmentsOverviewQuery({
    variables: {
      input: nextAppointmentsInput(10),
    },
  })

  const treatment = data?.healthDirectorateTreatment

  const firstTwoAppointments =
    appointmentsData?.healthDirectoratePaginatedAppointments?.data.slice(
      0,
      2,
    ) ?? []

  const paths = useTreatmentScopedPaths()
  const educationalContentPath = generatePath(
    HealthPaths.HealthTreatmentEducationalContent,
    { treatmentId },
  )

  const { value: messagesEnabled } = useFeatureFlag(
    Features.isServicePortalHealthMessagesPageEnabled,
    false,
  )
  const { value: questionnairesEnabled } = useFeatureFlag(
    Features.isServicePortalHealthQuestionnairesPageEnabled,
    false,
  )
  const showMessages = messagesEnabled && !!treatment?.supportsMessaging

  const linkCards = [
    ...(questionnairesEnabled
      ? [
          {
            label: formatMessage(messages.questionnaires),
            to: paths.questionnaires,
            lastSentAt: treatment?.lastQuestionnaireSentAt,
          },
        ]
      : []),
    {
      label: formatMessage(m.healthTreatmentEducationalContent),
      to: educationalContentPath,
      lastSentAt: treatment?.lastDocumentSentAt,
    },
  ]

  const quickLinks = [
    ...(showMessages
      ? [
          {
            href: paths.conversations,
            label: formatMessage(m.messages),
          },
        ]
      : []),
    ...(questionnairesEnabled
      ? [
          {
            href: paths.questionnaires,
            label: formatMessage(messages.questionnaires),
          },
        ]
      : []),
    {
      href: educationalContentPath,
      label: formatMessage(m.healthTreatmentEducationalContent),
    },
  ]

  return (
    <IntroWrapper
      title={treatment?.name ?? formatMessage(m.healthTreatment)}
      intro={
        treatment?.departmentName
          ? formatMessage(messages.treatmentIntroWithDepartment, {
              department: treatment.departmentName,
            })
          : formatMessage(messages.treatmentIntro)
      }
      serviceProvider={{
        slug: STAFRAEN_HEILSA_SLUG,
        tooltip: formatMessage(messages.stafraenHeilsaTreatmentTooltip),
      }}
      marginBottom={[0, 0, 0, 2]}
    >
      {error && !loading ? (
        <Problem error={error} noBorder={false} />
      ) : initialLoading ? (
        <CardLoader />
      ) : !treatment ? (
        <Problem type="no_data" noBorder={false} />
      ) : (
        <>
          <Box marginBottom={4}>
            <Inline space={1}>
              {quickLinks.map((link) => (
                <LinkResolver key={link.href} href={link.href}>
                  <Tag variant="blue">{link.label}</Tag>
                </LinkResolver>
              ))}
            </Inline>
          </Box>
          <Box>
            <Text
              variant="eyebrow"
              color="purple400"
              fontWeight="semiBold"
              marginBottom={2}
            >
              {formatMessage(m.myInfo)}
            </Text>
            <GridRow rowGap={2}>
              {linkCards.map((card) => (
                <GridColumn key={card.to} span={['12/12', '12/12', '6/12']}>
                  <InfoCard
                    variant="link"
                    title={card.label}
                    to={card.to}
                    description={
                      card.lastSentAt
                        ? formatMessage(messages.lastSent, {
                            date: formatDate(card.lastSentAt),
                          })
                        : undefined
                    }
                  />
                </GridColumn>
              ))}
            </GridRow>
          </Box>

          {messagesEnabled && (treatment.recentConversations?.length ?? 0) > 0 && (
            <Box marginTop={[3, 3, 6]}>
              <TreatmentMessages
                conversations={treatment.recentConversations ?? []}
                newMessageHref={
                  showMessages ? paths.conversationsNew : undefined
                }
              />
            </Box>
          )}

          <Box marginTop={6}>
            <Appointments
              data={{
                data: { data: firstTwoAppointments },
                loading: appointmentsLoading,
                error: !!appointmentsError,
              }}
              showLinkButton
            />
          </Box>
        </>
      )}
    </IntroWrapper>
  )
}

export default TreatmentOverview
