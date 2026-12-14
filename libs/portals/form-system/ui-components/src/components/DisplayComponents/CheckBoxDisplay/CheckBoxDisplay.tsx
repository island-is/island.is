import { FormSystemField } from '@island.is/api/schema'
import { Box, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'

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
  requiredMissing = false,
}: Props) => {
  const { lang } = useLocale()

  const options = item.fieldSettings?.isCheckboxGroup
    ? (item.list ?? [])
        .filter((option) => option != null)
        .map((option, index) => ({
          id: option.id,
          name: option.label,
          index,
        }))
    : []
  const rows =
    options.length > 0
      ? options
      : [{ id: item.id, name: item.name, index: valueIndex }]

  return (
    <>
      {rows.map(({ id, name, index }) => {
        const value = normalizeCheckboxValue(
          item.values?.[index]?.json?.checkboxValue,
        )
        const answer = ANSWER_MAP[lang][value]
        return (
          <Box
            key={id}
            display="flex"
            flexDirection="column"
            justifyContent="spaceBetween"
            height="full"
          >
            <Text as="p" fontWeight="semiBold">
              {name?.[lang]}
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
