import { FormSystemField } from '@island.is/api/schema'
import { getApplicationValueDisplayMetadata } from '@island.is/form-system/shared'
import { Box, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { hasRequiredCheckboxes } from '../../../lib/hasFieldValueError'
import { renderInformationText } from '../../../lib/renderInformationText'

interface Props {
  item: FormSystemField
  valueIndex: number
  requiredMissing?: boolean
}

const ANSWER_MAP = {
  is: {
    true: 'Valið',
    false: 'Ekki valið',
  },
  en: {
    true: 'Checked',
    false: 'Unchecked',
  },
} as const

const normalizeCheckboxValue = (rawValue: unknown): 'true' | 'false' => {
  if (typeof rawValue === 'boolean') return rawValue ? 'true' : 'false'
  if (rawValue === 'true') return 'true'
  if (rawValue === 'false') return 'false'
  return 'false'
}

export const CheckBoxDisplay = ({
  item,
  valueIndex,
  requiredMissing: fieldMissing = false,
}: Props) => {
  const { lang } = useLocale()
  const hasRequiredOptions = hasRequiredCheckboxes(item)

  const options = item.fieldSettings?.isCheckboxGroup
    ? (item.list ?? [])
        .filter((option) => option != null)
        .map((option, index) => ({
          id: option.id,
          name: option.label,
          isRequired: option.isRequired,
          index,
        }))
    : []
  const rows =
    options.length > 0
      ? options
      : [
          {
            id: item.id,
            name: item.name,
            index: valueIndex,
            isRequired: item.values?.[valueIndex]?.displayMetadata?.isRequired,
          },
        ]

  return (
    <>
      {rows.map(({ id, name, index, isRequired }) => {
        const value = normalizeCheckboxValue(
          item.values?.[index]?.json?.checkboxValue,
        )
        const answer = ANSWER_MAP[lang][value]
        const requiredMissing =
          fieldMissing &&
          (!hasRequiredOptions || (isRequired && value === 'false'))
        const caption = name?.[lang] ?? ''
        const providerLabel =
          options.length === 0 &&
          getApplicationValueDisplayMetadata(
            item.fieldType,
            item.values?.[index]?.displayMetadata,
          )
        return (
          <Box
            key={id}
            display="flex"
            flexDirection="column"
            justifyContent="spaceBetween"
            height="full"
          >
            <Text as="p" fontWeight="semiBold">
              {providerLabel ? caption : renderInformationText(caption)}
              {requiredMissing && (
                <>
                  {' '}
                  <Text as="span" fontWeight="medium" color="red600">
                    *
                  </Text>
                </>
              )}
            </Text>

            <Box marginLeft={2}>
              {requiredMissing && (
                <>
                  {' '}
                  <Text as="span" fontWeight="light" color="red600">
                    {answer}
                  </Text>
                </>
              )}
              {!requiredMissing && <Text fontWeight="light">{answer}</Text>}
            </Box>
          </Box>
        )
      })}
    </>
  )
}
