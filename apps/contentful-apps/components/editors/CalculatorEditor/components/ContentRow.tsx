import { DialogsAPI } from '@contentful/app-sdk'
import {
  FormControl,
  IconButton,
  Stack,
  Text,
} from '@contentful/f36-components'
import { DeleteIcon } from '@contentful/f36-icons'

import type {
  CalculatorInputContentField,
  CalculatorLocalizedMarkdown,
  CalculatorOutputContentField,
} from '@island.is/tax-calculators'

import type { CalculatorTokenOption } from '../tokens'
import { isBlankMarkdown } from '../utils'
import { LocalizedMarkdownFields } from './LocalizedMarkdownFields'
import * as styles from './CalculatorEditor.css'

interface Props {
  field: CalculatorOutputContentField | CalculatorInputContentField
  isDisabled?: boolean
  issues?: string[]
  dialogs: DialogsAPI
  tokenOptions?: CalculatorTokenOption[]
  onChange: (content: CalculatorLocalizedMarkdown) => void
  onRemove: () => void
}

export const ContentRow = ({
  field,
  isDisabled,
  issues,
  dialogs,
  tokenOptions,
  onChange,
  onRemove,
}: Props) => {
  return (
    <Stack
      flexDirection="column"
      alignItems="stretch"
      spacing="spacingXs"
      className={styles.fieldRow}
    >
      <Stack flexDirection="row" alignItems="center" spacing="spacingXs">
        <Text fontWeight="fontWeightMedium" className={styles.grow}>
          Content
        </Text>
        <IconButton
          aria-label="Remove content"
          icon={<DeleteIcon />}
          isDisabled={isDisabled}
          onClick={onRemove}
        />
      </Stack>

      {isBlankMarkdown(field.content?.is) && (
        <Text fontColor="gray600" fontSize="fontSizeS">
          This row isn&apos;t saved until it has Icelandic content.
        </Text>
      )}

      <LocalizedMarkdownFields
        rowKey={field.uid}
        label="Content"
        value={field.content}
        isDisabled={isDisabled}
        dialogs={dialogs}
        tokenOptions={tokenOptions}
        onChange={(next) => onChange(next)}
      />

      {issues?.map((issue) => (
        <FormControl key={issue} isInvalid marginBottom="none">
          <FormControl.ValidationMessage>{issue}</FormControl.ValidationMessage>
        </FormControl>
      ))}
    </Stack>
  )
}
