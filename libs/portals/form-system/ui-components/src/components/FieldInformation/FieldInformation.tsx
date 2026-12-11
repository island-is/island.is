import { FormSystemField } from '@island.is/api/schema'
import { Box, Text, Tooltip } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { FieldTypesEnum } from '../../lib/enums'
import { renderInformationText } from '../../lib/renderInformationText'

interface Props {
  item: FormSystemField
  informationOnly?: boolean
}

export const FieldInformation = ({ item, informationOnly = false }: Props) => {
  const { lang } = useLocale()
  const informationText =
    !informationOnly &&
    (item.fieldType === FieldTypesEnum.MESSAGE ||
      item.fieldType === FieldTypesEnum.APPLICANT)
      ? ''
      : item.informationText?.[lang] ?? ''
  const hideStandaloneTooltip =
    item.fieldType === FieldTypesEnum.TEXTBOX ||
    item.fieldType === FieldTypesEnum.NUMBERBOX ||
    item.fieldType === FieldTypesEnum.CHECKBOX ||
    item.fieldType === FieldTypesEnum.APPLICANT ||
    item.fieldType === FieldTypesEnum.PHONE_NUMBER ||
    item.fieldType === FieldTypesEnum.EMAIL ||
    item.fieldType === FieldTypesEnum.NATIONAL_ID
  const tooltip =
    informationOnly || hideStandaloneTooltip ? '' : item.tooltip?.[lang] ?? ''

  if (!informationText.trim() && !tooltip.trim()) return null

  return (
    <Box
      marginBottom={2}
      display="flex"
      alignItems="flexStart"
      justifyContent="spaceBetween"
    >
      {informationText.trim() && (
        <Text whiteSpace="breakSpaces">
          {renderInformationText(informationText)}
        </Text>
      )}
      {tooltip.trim() && <Tooltip text={tooltip} />}
    </Box>
  )
}
