import { AlertMessage, Box, Text } from '@island.is/island-ui/core'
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
import { useEducationHistory } from './useEducationHistory'

const joinDefined = (parts: Array<string | null | undefined>) =>
  parts.filter(Boolean).join(', ')

const byDateDesc = <T,>(items: T[], getDate: (item: T) => string | null) =>
  [...items].sort(
    (a, b) =>
      new Date(getDate(b) ?? 0).getTime() - new Date(getDate(a) ?? 0).getTime(),
  )

export const EducationHistory = () => {
  const { formatMessage } = useLocale()
  const {
    primarySchool,
    secondarySchool,
    university,
    drivingSchool,
  } = useEducationHistory()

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
  const secondary = byDateDesc(
    secondarySchool.items,
    (item) => item.diplomaDate ?? null,
  )
  const universityItems = byDateDesc(
    university.items,
    (item) => item.graduationDate,
  )
  const book = drivingSchool.book

  const cards = [
    levelCard(
      formatMessage(coreMessages.educationGrunnskoli),
      EducationPaths.EducationPrimarySchool,
      primarySchool,
      primary && {
        description: joinDefined([
          primary.organizationName,
          primary.yearInterval,
        ]),
      },
    ),
    levelCard(
      formatMessage(coreMessages.educationFramhskoli),
      EducationPaths.EducationFramhskoliGraduationOverview,
      secondarySchool,
      secondary[0] && {
        description: withMore(
          joinDefined([secondary[0].diplomaName, secondary[0].organisation]),
          secondary.length,
        ),
      },
    ),
    levelCard(
      formatMessage(coreMessages.educationHaskoli),
      EducationPaths.EducationHaskoliGraduation,
      university,
      universityItems[0] && {
        description: withMore(
          joinDefined([
            universityItems[0].degree,
            universityItems[0].studyProgram,
            universityItems[0].institution.displayName,
          ]),
          universityItems.length,
        ),
      },
    ),
    levelCard(
      formatMessage(coreMessages.vehiclesDrivingLessons),
      EducationPaths.EducationDrivingLessons,
      drivingSchool,
      book && {
        description: formatMessage(om.historyDriving, {
          category: book.licenseCategory,
          date: formatDate(book.createdOn),
        }),
        tags: book.statusName
          ? [{ label: book.statusName, variant: 'blue' as const }]
          : undefined,
      },
    ),
  ].filter(isDefined)

  const failedUniversities = university.institutionErrors
    .map((item) => item.institution.displayName)
    .filter(isDefined)
    .join(', ')

  return (
    <Box marginTop={5}>
      <Text variant="eyebrow" color="foregroundBrandSecondary" marginBottom={2}>
        {formatMessage(coreMessages.educationCareer)}
      </Text>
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
