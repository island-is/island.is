import { useId } from 'react'
import Markdown from 'markdown-to-jsx'
import { Badge, Box, Text } from '@contentful/f36-components'

import {
  calculatorToken,
  findCalculatorTokens,
  replaceCalculatorTokens,
} from '@island.is/tax-calculators'

import type { CalculatorTokenOption } from '../tokens'
import * as styles from './CalculatorEditor.css'

export const TokenPreview = ({
  markdown,
  options,
  label,
}: {
  markdown: string
  options: CalculatorTokenOption[]
  label: string
}) => {
  const labelId = useId()

  if (findCalculatorTokens(markdown).length === 0) return null

  const labels = new Map(
    options.map((option) => [
      calculatorToken(option.source, option.key),
      option.label,
    ]),
  )
  const chips: { label: string; known: boolean }[] = []
  const source = replaceCalculatorTokens(markdown, (token) => {
    const normalized = calculatorToken(token.source, token.key)
    const chipLabel = labels.get(normalized)
    chips.push({ label: chipLabel ?? normalized, known: Boolean(chipLabel) })
    return `<TokenChip index="${chips.length - 1}" />`
  })

  const TokenChip = ({ index }: { index: string }) => {
    const chip = chips[Number(index)]
    return (
      <Badge variant={chip?.known ? 'primary' : 'negative'}>
        {chip?.label}
      </Badge>
    )
  }

  return (
    <Box
      role="group"
      aria-labelledby={labelId}
      className={styles.tokenPreview}
      marginTop="spacingXs"
    >
      <Text id={labelId} fontColor="gray600" fontSize="fontSizeS">
        {label}
      </Text>
      <Markdown
        options={{ overrides: { TokenChip: { component: TokenChip } } }}
      >
        {source}
      </Markdown>
    </Box>
  )
}
