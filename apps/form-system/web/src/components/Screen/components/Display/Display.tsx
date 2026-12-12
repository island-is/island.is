import { FormSystemField } from '@island.is/api/schema'
import {
  ApplicantDisplay,
  AssetDisplay,
  CheckBoxDisplay,
  DateDisplay,
  DefaultDisplay,
  FieldTypesEnum,
  FileUploadDisplay,
  NationalIdDisplay,
  PhoneNumberDisplay,
  populatedItemField,
} from '@island.is/form-system/ui'
import { Box } from '@island.is/island-ui/core'
import { hasError } from '../../../../utils/validation'

interface Props {
  field: FormSystemField
  valueIndex?: number
  requiredMissing?: boolean
}

const FIELD_COMPONENT_MAP = {
  [FieldTypesEnum.BANK_ACCOUNT]: DefaultDisplay,
  [FieldTypesEnum.ISK_NUMBERBOX]: DefaultDisplay,
  [FieldTypesEnum.ISK_SUMBOX]: DefaultDisplay,
  [FieldTypesEnum.EMAIL]: DefaultDisplay,
  [FieldTypesEnum.NATIONAL_ID]: NationalIdDisplay,
  [FieldTypesEnum.PHONE_NUMBER]: PhoneNumberDisplay,
  [FieldTypesEnum.TEXTBOX]: DefaultDisplay,
  [FieldTypesEnum.NUMBERBOX]: DefaultDisplay,
  [FieldTypesEnum.TIME_INPUT]: DefaultDisplay,
  [FieldTypesEnum.DATE_PICKER]: DateDisplay,
  [FieldTypesEnum.DROPDOWN_LIST]: DefaultDisplay,
  [FieldTypesEnum.CHECKBOX]: CheckBoxDisplay,
  [FieldTypesEnum.FILE]: FileUploadDisplay,
  [FieldTypesEnum.PROPERTY_NUMBER]: DefaultDisplay,
  [FieldTypesEnum.RADIO_BUTTONS]: DefaultDisplay,
  [FieldTypesEnum.MESSAGE]: DefaultDisplay,
  [FieldTypesEnum.APPLICANT]: ApplicantDisplay,
  [FieldTypesEnum.PAYMENT_QUANTITY]: DefaultDisplay,
  [FieldTypesEnum.ASSETS]: AssetDisplay,
  [FieldTypesEnum.FAMILY]: NationalIdDisplay,
} as const

export const Display = ({
  field,
  valueIndex = 0,
  requiredMissing = false,
}: Props) => {
  const items =
    field.values?.flatMap((value, index) =>
      value != null ? [{ value, index }] : [],
    ) ?? []
  const fieldItems = {
    item: field,
    valueIndex,
    requiredMissing,
  }

  const FieldComponent =
    field.fieldType != null
      ? (FIELD_COMPONENT_MAP[
          field.fieldType as keyof typeof FIELD_COMPONENT_MAP
        ] as React.ElementType)
      : DefaultDisplay

  return (
    <Box paddingLeft={2} marginTop={1}>
      {!field.fieldSettings?.isCheckboxGroup &&
      items.some(({ value }) => value.displayMetadata != null) ? (
        items.map(({ value, index }) => {
          const item = populatedItemField(field, index)
          return (
            <FieldComponent
              key={value.id ?? index}
              item={
                field.fieldType === FieldTypesEnum.FILE
                  ? { ...item, values: [value] }
                  : item
              }
              valueIndex={index}
              requiredMissing={
                field.fieldType === FieldTypesEnum.FILE
                  ? Boolean(field.isRequired) && hasError(field, index)
                  : requiredMissing
              }
            />
          )
        })
      ) : (
        <FieldComponent {...fieldItems} />
      )}
    </Box>
  )
}
