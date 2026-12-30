import { FormSystemField } from '@island.is/api/schema'
import { Box, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { m } from '../../../lib/messages'

interface Props {
  item: FormSystemField
  valueIndex: number
  requiredMissing?: boolean
  labelSuffix?: React.ReactNode
}

export const DateDisplay = ({
  item,
  valueIndex,
  requiredMissing = false,
  labelSuffix,
}: Props) => {
  const { formatDate, lang, formatMessage } = useLocale()

  const formatDateValue = (raw: unknown) => {
    if (raw == null) return ''

    const asDate =
      raw instanceof Date
        ? raw
        : new Date(typeof raw === 'string' ? raw : String(raw))

    if (Number.isNaN(asDate.getTime())) return ''

    return formatDate(asDate, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  }

  const raw = item.values?.[valueIndex]
  const value = formatDateValue(raw?.json?.date)

  return (
    <Box
      display="flex"
      flexDirection="column"
      justifyContent="spaceBetween"
      height="full"
    >
      <Text as="p" fontWeight="semiBold">
        {item.name?.[lang]}
        {labelSuffix}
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
              {formatMessage(m.missingValue)}
            </Text>
          </>
        )}
        {!requiredMissing && <Text fontWeight="light">{value}</Text>}
      </Box>
    </Box>
  )
}
