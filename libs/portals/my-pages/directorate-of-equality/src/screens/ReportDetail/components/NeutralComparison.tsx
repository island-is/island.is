import {
  AlertMessage,
  Box,
  StatisticCard,
  Text,
} from '@island.is/island-ui/core'
import {
  DirectorateOfEqualityNeutralComparison,
  DirectorateOfEqualityNeutralComparisonBlocker,
  DirectorateOfEqualityNeutralComparisonWarning,
  DirectorateOfEqualityNeutralGap,
  DirectorateOfEqualityNeutralGapDirection,
} from '@island.is/api/schema'
import { useLocale } from '@island.is/localization'

import { formatPercent } from '../../../lib/format'
import { messages } from '../../../lib/messages'

const neutralDirectionMessage = (
  direction: DirectorateOfEqualityNeutralGapDirection,
) =>
  direction === DirectorateOfEqualityNeutralGapDirection.NEUTRAL
    ? messages.directionNeutral
    : direction === DirectorateOfEqualityNeutralGapDirection.MALE
    ? messages.directionMenNeutralComparison
    : messages.directionNone

export const NeutralComparison = ({
  comparison,
}: {
  comparison: DirectorateOfEqualityNeutralComparison
}) => {
  const { formatMessage } = useLocale()

  const gapCard = (
    title: string,
    gap?: DirectorateOfEqualityNeutralGap | null,
  ) => (
    <StatisticCard
      title={title}
      content={
        gap
          ? formatMessage(messages.gapWithDirection, {
              value: formatPercent(gap.percent, 2),
              direction: formatMessage(neutralDirectionMessage(gap.direction)),
            })
          : '–'
      }
    />
  )

  return (
    <>
      <Text variant="h4" as="h3" marginBottom={1}>
        {formatMessage(messages.neutralComparisonTitle)}
      </Text>
      <Text marginBottom={3}>
        {formatMessage(messages.neutralComparisonInfoOnly)}
      </Text>
      {comparison.blockers.map((blocker) => (
        <Box key={blocker} marginBottom={2}>
          <AlertMessage
            type="info"
            message={formatMessage(
              blocker ===
                DirectorateOfEqualityNeutralComparisonBlocker.EMPTY_MALE_COHORT
                ? messages.neutralBlockerEmptyMale
                : messages.neutralBlockerEmptyNeutral,
            )}
          />
        </Box>
      ))}
      {comparison.available && (
        <Box
          display="flex"
          columnGap={[0, 0, 0, 4]}
          rowGap={[2, 2, 2, 0]}
          flexDirection={['column', 'column', 'column', 'row']}
        >
          {gapCard(
            formatMessage(messages.neutralComparisonAdjusted),
            comparison.adjustedGap,
          )}
          {gapCard(
            formatMessage(messages.neutralComparisonRaw),
            comparison.rawGap,
          )}
        </Box>
      )}
      {comparison.available &&
        comparison.warnings.map((warning) => (
          <Box key={warning} marginTop={2}>
            <Text variant="small">
              {formatMessage(
                warning ===
                  DirectorateOfEqualityNeutralComparisonWarning.NO_SCORE_OVERLAP
                  ? messages.neutralWarningNoScoreOverlap
                  : messages.neutralWarningNoScoreVariation,
              )}
            </Text>
          </Box>
        ))}
      {comparison.counts.excluded > 0 && (
        <Box marginTop={2}>
          <Text variant="small">
            {formatMessage(messages.neutralRowsExcluded, {
              excluded: comparison.counts.excluded,
            })}
          </Text>
        </Box>
      )}
      {comparison.headcount != null && (
        <Box marginTop={2}>
          <Text variant="small" color="dark350">
            {formatMessage(messages.neutralComparisonHeadcount, {
              headcount: comparison.headcount,
              male: comparison.counts.male,
              neutral: comparison.counts.neutral,
            })}
          </Text>
        </Box>
      )}
    </>
  )
}
