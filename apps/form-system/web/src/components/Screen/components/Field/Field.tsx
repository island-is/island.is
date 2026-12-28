import { FormSystemField } from '@island.is/api/schema'
import {
  Banknumber,
  Checkbox,
  CheckboxListError,
  CurrencyField,
  CurrencySumField,
  DatePicker,
  Email,
  FieldTypesEnum,
  FieldInformation,
  FileUpload,
  List,
  MessageWithLink,
  NationalId,
  NumberInput,
  PaymentQuantity,
  PhoneNumber,
  PropertyNumber,
  Radio,
  Registration,
  TextInput,
  TimeInput,
  Asset,
  Family,
  populatedItemField,
} from '@island.is/form-system/ui'
import { Box, Text, Tooltip } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { useFormContext } from 'react-hook-form'
import { useApplicationContext } from '../../../../context/ApplicationProvider'

interface Props {
  field: FormSystemField
  valueIndex?: number
  groupNumber?: number
  isMultisetItem?: boolean
}

const FIELD_COMPONENT_MAP = {
  [FieldTypesEnum.BANK_ACCOUNT]: Banknumber,
  [FieldTypesEnum.CHECKBOX]: Checkbox,
  [FieldTypesEnum.ISK_NUMBERBOX]: CurrencyField,
  [FieldTypesEnum.ISK_SUMBOX]: CurrencySumField,
  [FieldTypesEnum.EMAIL]: Email,
  [FieldTypesEnum.FILE]: FileUpload,
  [FieldTypesEnum.NATIONAL_ID]: NationalId,
  [FieldTypesEnum.PHONE_NUMBER]: PhoneNumber,
  [FieldTypesEnum.PROPERTY_NUMBER]: PropertyNumber,
  [FieldTypesEnum.RADIO_BUTTONS]: Radio,
  [FieldTypesEnum.TEXTBOX]: TextInput,
  [FieldTypesEnum.TIME_INPUT]: TimeInput,
  [FieldTypesEnum.DROPDOWN_LIST]: List,
  [FieldTypesEnum.DATE_PICKER]: DatePicker,
  [FieldTypesEnum.MESSAGE]: MessageWithLink,
  [FieldTypesEnum.NUMBERBOX]: NumberInput,
  [FieldTypesEnum.PAYMENT_QUANTITY]: PaymentQuantity,
  [FieldTypesEnum.ASSETS]: Asset,
  [FieldTypesEnum.FAMILY]: Family,
  [FieldTypesEnum.REGISTRATION]: Registration,
} as const

export const Field = ({
  field,
  valueIndex = 0,
  groupNumber,
  isMultisetItem = false,
}: Props) => {
  const { dispatch, state } = useApplicationContext()
  const { control } = useFormContext()
  const { lang } = useLocale()

  const fieldItems = {
    item: field,
    valueIndex,
    control,
    dispatch,
    ...(field.fieldType === FieldTypesEnum.BANK_ACCOUNT && { state }),
    ...(field.fieldType === FieldTypesEnum.ISK_SUMBOX && { state }),
    ...(field.fieldType === FieldTypesEnum.ASSETS && { state, field }),
    ...(field.fieldType === FieldTypesEnum.FAMILY && { state, field }),
    ...(field.fieldType === FieldTypesEnum.FILE && { state }),
    ...(field.fieldType === FieldTypesEnum.REGISTRATION && { state }),
    ...(field.fieldType === FieldTypesEnum.RADIO_BUTTONS && { state }),
    ...(field.fieldType === FieldTypesEnum.DROPDOWN_LIST && {
      slug: state.application.slug,
      isTest: state.application.isTest,
      orgNationalId: state.application.organizationNationalId,
      state,
    }),
  }

  const FieldComponent =
    field.fieldType != null
      ? (FIELD_COMPONENT_MAP[
          field.fieldType as keyof typeof FIELD_COMPONENT_MAP
        ] as React.ElementType)
      : undefined
  const populatedItems =
    field.values?.flatMap((value, index) =>
      value != null ? [{ value, index }] : [],
    ) ?? []
  const groupHeading = groupNumber !== undefined && (
    <Box marginBottom={1}>
      <Text variant="h4">{groupNumber}.</Text>
    </Box>
  )

  if (
    !field.fieldSettings?.isCheckboxGroup &&
    populatedItems.some(({ value }) => value.displayMetadata != null)
  ) {
    return (
      <Box marginTop={4}>
        {groupHeading}
        {field.fieldType !== FieldTypesEnum.MESSAGE && (
          <FieldInformation
            item={field}
            informationOnly
            showName={field.fieldType === FieldTypesEnum.CHECKBOX}
          />
        )}
        {populatedItems
          .filter(({ index }) => !isMultisetItem || index === valueIndex)
          .map(({ value, index }) => {
            const item = populatedItemField(field, index)
            const label = item.name?.[lang]
            const tooltip = item.tooltip?.[lang]
            const subLabel = item.fieldSettings?.subLabel?.[lang]
            const showTooltip =
              field.fieldType === FieldTypesEnum.FILE ||
              field.fieldType === FieldTypesEnum.MESSAGE ||
              field.fieldType === FieldTypesEnum.ASSETS
            return (
              <Box key={value.id ?? index} marginBottom={2}>
                {field.fieldType === FieldTypesEnum.MESSAGE ? (
                  <MessageWithLink item={item}>
                    {label && <Text fontWeight="semiBold">{label}</Text>}
                    <Text whiteSpace="breakSpaces">{value.json?.text}</Text>
                  </MessageWithLink>
                ) : (
                  FieldComponent && (
                    <FieldComponent
                      {...fieldItems}
                      item={item}
                      valueIndex={index}
                    />
                  )
                )}
                {subLabel && field.fieldType !== FieldTypesEnum.CHECKBOX && (
                  <Text variant="small">{subLabel}</Text>
                )}
                {showTooltip && tooltip && <Tooltip text={tooltip} />}
              </Box>
            )
          })}
        {field.fieldType === FieldTypesEnum.CHECKBOX && (
          <CheckboxListError item={field} />
        )}
      </Box>
    )
  }

  return (
    <Box marginTop={4}>
      {groupHeading}
      <FieldInformation item={field} />
      {FieldComponent ? <FieldComponent {...fieldItems} /> : null}
      {field.fieldType === FieldTypesEnum.CHECKBOX &&
        !field.fieldSettings?.isCheckboxGroup && (
          <CheckboxListError item={field} />
        )}
    </Box>
  )
}
