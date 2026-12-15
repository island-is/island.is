import {
  AlertMessage,
  Box,
  GridColumn,
  GridContainer,
  GridRow,
  Text,
  VisuallyHidden,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import {
  InfoCardGrid,
  LinkButton,
  m as coreMessages,
} from '@island.is/portals/my-pages/core'
import { ReactNode } from 'react'
import { educationOverviewMessages as om } from '../../lib/messages'
import { EducationPaths } from '../../lib/paths'
import {
  EducationHistoryState,
  EducationLevel,
  isHistoryEmpty,
  isHistoryLoading,
  LevelState,
} from './educationHistory.mapper'
import { EducationHistoryCard } from './EducationHistoryCard'

const HEADING_ID = 'education-history-heading'
const MAX_CARDS = 4

interface LevelSectionProps {
  level: EducationLevel
  title: string
  href: string
  state: LevelState
  seeAllLabel?: string
  note?: string
  alert?: ReactNode
}

const LevelSection = ({
  level,
  title,
  href,
  state,
  seeAllLabel,
  note,
  alert,
}: LevelSectionProps) => {
  const headingId = `education-history-${level}`
  const items = state.items.slice(0, MAX_CARDS)

  let content: ReactNode = null
  if (state.loading) {
    content = <InfoCardGrid cards={[{ title, loading: true }]} />
  } else if (state.error) {
    content = <InfoCardGrid cards={[{ title, to: href, error: true }]} />
  } else if (items.length > 0) {
    content = (
      <GridContainer>
        <GridRow rowGap={2}>
          {items.map((item) => (
            <GridColumn
              key={item.id}
              span={['12/12', '12/12', '12/12', '6/12']}
            >
              <EducationHistoryCard item={item} />
            </GridColumn>
          ))}
        </GridRow>
      </GridContainer>
    )
  }

  if (!content && !alert) return null

  return (
    <Box component="section" aria-labelledby={headingId} marginBottom={5}>
      <Box
        display="flex"
        justifyContent="spaceBetween"
        alignItems="flexEnd"
        columnGap={2}
        marginBottom={2}
      >
        <Box>
          <Text
            variant="eyebrow"
            as="h3"
            id={headingId}
            color="foregroundBrandSecondary"
          >
            {title}
          </Text>
          {note && (
            <Text variant="small" marginTop={1}>
              {note}
            </Text>
          )}
        </Box>
        {seeAllLabel && items.length > 0 && (
          <LinkButton
            to={href}
            text={seeAllLabel}
            variant="text"
            icon="arrowForward"
          />
        )}
      </Box>
      {alert}
      {content}
    </Box>
  )
}

export const EducationHistory = ({
  history,
}: {
  history: EducationHistoryState
}) => {
  const { formatMessage } = useLocale()
  const { primarySchool, secondarySchool, university } = history
  const loading = isHistoryLoading(history)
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
        {formatMessage(om.historyTitle)}
      </Text>
      <Box role="status">
        <VisuallyHidden>
          {loading ? formatMessage(om.historyLoading) : ''}
        </VisuallyHidden>
      </Box>
      {isHistoryEmpty(history) ? (
        <InfoCardGrid
          cards={[]}
          empty={{ title: formatMessage(om.historyEmpty) }}
        />
      ) : (
        <>
          <LevelSection
            level="university"
            title={formatMessage(coreMessages.educationHaskoli)}
            href={EducationPaths.EducationHaskoliGraduation}
            state={university}
            seeAllLabel={formatMessage(om.historyAllUniversity)}
            alert={
              !university.loading &&
              failedUniversities && (
                <Box marginBottom={2}>
                  <AlertMessage
                    type="warning"
                    title={formatMessage(coreMessages.couldNotFetchAllItems)}
                    message={formatMessage(
                      coreMessages.couldNotFetchAllItemsDetail,
                      { arg: failedUniversities },
                    )}
                  />
                </Box>
              )
            }
          />
          <LevelSection
            level="secondarySchool"
            title={formatMessage(coreMessages.educationFramhskoli)}
            href={EducationPaths.EducationFramhskoliGraduationOverview}
            state={secondarySchool}
            seeAllLabel={formatMessage(om.historyAllDiplomas)}
          />
          <LevelSection
            level="primarySchool"
            title={formatMessage(coreMessages.educationGrunnskoli)}
            href={EducationPaths.EducationPrimarySchool}
            state={primarySchool}
            note={formatMessage(om.historyPrimaryNote)}
          />
        </>
      )}
    </Box>
  )
}
