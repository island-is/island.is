import {
  AlertMessage,
  Box,
  Text,
  VisuallyHidden,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import {
  formatDate,
  InfoCardGrid,
  InfoCardProps,
  m as coreMessages,
} from '@island.is/portals/my-pages/core'
import { isDefined } from '@island.is/shared/utils'
import { educationOverviewMessages as om } from '../../lib/messages'
import { EducationPaths } from '../../lib/paths'
import {
  EducationHistoryState,
  isHistoryLoading,
} from './educationHistory.mapper'

const HEADING_ID = 'education-history-heading'

const joinDefined = (parts: Array<string | null | undefined>) =>
  parts.filter(Boolean).join(', ')

export const EducationHistory = ({
  history,
}: {
  history: EducationHistoryState
}) => {
  const { formatMessage } = useLocale()
  const { primarySchool, secondarySchool, university, drivingSchool } = history
  const loading = isHistoryLoading(history)

  const withMore = (text: string, total: number) =>
    total > 1
      ? `${text} ${formatMessage(om.historyMore, { count: total - 1 })}`
      : text

  const levelCard = (
    title: string,
    to: string,
    state: { loading: boolean; error?: unknown },
    content: Partial<InfoCardProps> | null | undefined,
  ): InfoCardProps | null => {
    if (state.loading) return { title, loading: true }
    if (state.error) return { title, to, error: true }
    return content ? { title, to, ...content } : null
  }

  const primary = primarySchool.items[0]
  const secondary = secondarySchool.items[0]
  const latestUniversity = university.items[0]
  const book = drivingSchool.items[0]

  const cards = [
    levelCard(
      formatMessage(coreMessages.educationGrunnskoli),
      EducationPaths.EducationPrimarySchool,
      primarySchool,
      primary && {
        description: joinDefined([primary.title, primary.period]),
      },
    ),
    levelCard(
      formatMessage(coreMessages.educationFramhskoli),
      EducationPaths.EducationFramhskoliGraduationOverview,
      secondarySchool,
      secondary && {
        description: withMore(
          joinDefined([secondary.title, secondary.institution]),
          secondarySchool.items.length,
        ),
      },
    ),
    levelCard(
      formatMessage(coreMessages.educationHaskoli),
      EducationPaths.EducationHaskoliGraduation,
      university,
      latestUniversity && {
        description: withMore(
          joinDefined([latestUniversity.title, latestUniversity.institution]),
          university.items.length,
        ),
      },
    ),
    levelCard(
      formatMessage(coreMessages.vehiclesDrivingLessons),
      EducationPaths.EducationDrivingLessons,
      drivingSchool,
      book && {
        description: book.date
          ? formatMessage(om.historyDriving, {
              category: book.title,
              date: formatDate(book.date),
            })
          : formatMessage(om.historyDrivingCategory, { category: book.title }),
        tags: book.status
          ? [{ label: book.status, variant: 'blue' as const }]
          : undefined,
      },
    ),
  ].filter(isDefined)

  const failedUniversities = university.failedInstitutions.join(', ')

  return (
    <Box
      component="section"
      aria-labelledby={HEADING_ID}
      aria-busy={loading}
      marginTop={5}
    >
      <Text
        variant="eyebrow"
        as="h2"
        id={HEADING_ID}
        color="foregroundBrandSecondary"
        marginBottom={2}
      >
        {formatMessage(coreMessages.educationCareer)}
      </Text>
      <Box role="status">
        <VisuallyHidden>
          {loading ? formatMessage(om.historyLoading) : ''}
        </VisuallyHidden>
      </Box>
      {!university.loading && failedUniversities && (
        <Box marginBottom={2}>
          <AlertMessage
            type="warning"
            title={formatMessage(coreMessages.couldNotFetchAllItems)}
            message={formatMessage(coreMessages.couldNotFetchAllItemsDetail, {
              arg: failedUniversities,
            })}
          />
        </Box>
      )}
      <InfoCardGrid
        variant="link"
        showArrow="hover"
        cards={cards}
        empty={{ title: formatMessage(om.historyEmpty) }}
      />
    </Box>
  )
}
