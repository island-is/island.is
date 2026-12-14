import { Box, RadioButton, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'

import { messages } from '../../lib/messages'

const HEADING_ID = 'salaryAnalysisResultsViewHeading'

/**
 * "Karlar og konur" is what the regulation asks for and what the salary PDF
 * prints: kynsegin are in no figure. "Með kynsegin" adds them to everything
 * descriptive; the binding gap and its verdict are the same in both.
 */
export type ResultsView = 'menAndWomen' | 'withNeutral'

type Props = {
  value: ResultsView
  onChange: (view: ResultsView) => void
}

export const ResultsViewSwitch = ({ value, onChange }: Props) => {
  const { formatMessage } = useLocale()
  const r = messages.salaryAnalysis.results
  const options: { view: ResultsView; label: string }[] = [
    { view: 'menAndWomen', label: formatMessage(r.viewMenAndWomen) },
    { view: 'withNeutral', label: formatMessage(r.viewWithNeutral) },
  ]

  return (
    <Box marginBottom={5}>
      <Text id={HEADING_ID} as="h4" variant="h5" marginBottom={2}>
        {formatMessage(r.viewSwitchHeading)}
      </Text>
      <Box
        role="radiogroup"
        aria-labelledby={HEADING_ID}
        display="flex"
        flexWrap="wrap"
        columnGap={4}
        rowGap={2}
      >
        {options.map((option) => (
          <RadioButton
            key={option.view}
            id={`salaryAnalysisResultsView-${option.view}`}
            name="salaryAnalysisResultsView"
            label={option.label}
            value={option.view}
            checked={value === option.view}
            onChange={() => onChange(option.view)}
          />
        ))}
      </Box>
      <Text variant="small" marginTop={2}>
        {formatMessage(
          value === 'withNeutral'
            ? r.viewWithNeutralHint
            : r.viewMenAndWomenHint,
        )}
      </Text>
    </Box>
  )
}
