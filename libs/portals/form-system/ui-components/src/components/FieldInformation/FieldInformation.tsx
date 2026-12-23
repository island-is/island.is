import { FormSystemField } from '@island.is/api/schema'
import { Box, Text, Tooltip } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { FieldTypesEnum } from '../../lib/enums'
import { renderInformationText } from '../../lib/renderInformationText'
import {
  hasRequiredCheckboxes,
  isCheckboxList,
} from '../../lib/hasFieldValueError'

interface Props {
  item: FormSystemField
  informationOnly?: boolean
  showName?: boolean
  requiredColor?: 'red600' | 'black'
}

export const FieldInformation = ({
  item,
  informationOnly = false,
  showName = false,
  requiredColor = 'red600',
}: Props) => {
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
  const name = showName ? item.name?.[lang]?.trim() : undefined
  const isList = isCheckboxList(item)
  const showRequiredStar = item.isRequired && !hasRequiredCheckboxes(item)
  const informationRequired = Boolean(
    isList && showRequiredStar && !item.name?.[lang]?.trim(),
  )

  if (!informationText.trim() && !tooltip.trim() && !name) return null

  return (
    <>
      {(informationText.trim() || tooltip.trim()) && (
        <Box
          marginBottom={2}
          display="flex"
          alignItems="flexStart"
          justifyContent="spaceBetween"
        >
          {informationText.trim() && (
            <Text id={`${item.id}-information`} whiteSpace="breakSpaces">
              {renderInformationText(informationText)}
              {informationRequired && (
                <Text as="span" color={requiredColor}>
                  {'\u00a0*'}
                </Text>
              )}
            </Text>
          )}
          {tooltip.trim() && <Tooltip text={tooltip} />}
        </Box>
      )}
      {name && (
        <Text as="h4" variant="h4" marginBottom={1}>
          {item.fieldType === FieldTypesEnum.CHECKBOX
            ? renderInformationText(name)
            : name}
          {showRequiredStar && (
            <Text as="span" color={requiredColor}>
              {'\u00a0*'}
            </Text>
          )}
        </Text>
      )}
    </>
  )
}
