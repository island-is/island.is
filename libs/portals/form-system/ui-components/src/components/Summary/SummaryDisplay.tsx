import { FormSystemField } from '@island.is/api/schema'
import { partyRole } from '@island.is/form-system/shared'
import { Box, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import type { ReactNode } from 'react'
import { format as formatNationalId } from 'kennitala'
import { FieldTypesEnum } from '../../lib/enums'
import { hasFieldValueError as hasError } from '../../lib/hasFieldValueError'
import { m } from '../../lib/messages'
import { populatedItemField } from '../../lib/populatedItemField'
import { renderInformationText } from '../../lib/renderInformationText'
import { ApplicantDisplay } from '../DisplayComponents/ApplicantDisplay/ApplicantDisplay'
import { AssetDisplay } from '../DisplayComponents/AssetDisplay/AssetDisplay'
import { DateDisplay } from '../DisplayComponents/DateDisplay/DateDisplay'
import { DefaultDisplay } from '../DisplayComponents/DefaultDisplay/DefaultDisplay'
import { FileUploadDisplay } from '../DisplayComponents/FileUploadDisplay/FileUploadDisplay'
import { NationalIdDisplay } from '../DisplayComponents/NationalIdDisplay/NationalIdDisplay'
import { PhoneNumberDisplay } from '../DisplayComponents/PhoneNumberDisplay/PhoneNumberDisplay'
import { MessageWithLink } from '../FieldComponents/MessageWithLink/MessageWithLink'
import { FieldInformation } from '../FieldInformation/FieldInformation'

interface Props {
  field: FormSystemField
  isParties?: boolean
  valueIndex?: number
  requiredMissing?: boolean
  applicantLabelsOnly?: boolean
  isRowMissing?: (valueIndex: number) => boolean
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
  [FieldTypesEnum.FILE]: FileUploadDisplay,
  [FieldTypesEnum.PROPERTY_NUMBER]: DefaultDisplay,
  [FieldTypesEnum.RADIO_BUTTONS]: DefaultDisplay,
  [FieldTypesEnum.APPLICANT]: ApplicantDisplay,
  [FieldTypesEnum.PAYMENT_QUANTITY]: DefaultDisplay,
  [FieldTypesEnum.ASSETS]: AssetDisplay,
  [FieldTypesEnum.FAMILY]: NationalIdDisplay,
  [FieldTypesEnum.NATIONAL_ID_WITH_ADDRESS]: NationalIdDisplay,
  [FieldTypesEnum.NATIONAL_ID_ESTATE]: NationalIdDisplay,
  [FieldTypesEnum.NATIONAL_ID_ALL]: NationalIdDisplay,
  [FieldTypesEnum.PAYER]: NationalIdDisplay,
  [FieldTypesEnum.CHILD]: NationalIdDisplay,
  [FieldTypesEnum.SPOUSE]: NationalIdDisplay,
  [FieldTypesEnum.REGISTRATION]: NationalIdDisplay,
} as const

export const CheckboxAnswer = ({
  checked,
  missing,
}: {
  checked: boolean
  missing?: boolean
}) => {
  const { lang } = useLocale()
  return (
    <Box marginLeft={2}>
      <Text color={missing ? 'red600' : 'dark400'}>
        {lang === 'is'
          ? checked
            ? 'Hakað við'
            : 'Ekki hakað við'
          : checked
          ? 'Checked'
          : 'Not checked'}
      </Text>
    </Box>
  )
}

export const AnswerBox = ({ children }: { children: ReactNode }) => (
  <Box
    marginTop={1}
    padding={2}
    border="standard"
    borderColor="blue200"
    borderRadius="standard"
  >
    {children}
  </Box>
)

const requiredStar = (
  <Text as="span" color="black">
    {'\u00a0*'}
  </Text>
)

const withFormattedIds = (item: FormSystemField): FormSystemField => {
  if (!item.values?.some((value) => value?.json?.nationalId)) return item
  return {
    ...item,
    values: item.values.map((value) => {
      const id = value?.json?.nationalId
      return id && /^\d{10}$/.test(id)
        ? {
            ...value,
            json: { ...value?.json, nationalId: formatNationalId(id) },
          }
        : value
    }),
  }
}

export const SummaryDisplay = ({
  field,
  isParties = false,
  valueIndex,
  requiredMissing = false,
  applicantLabelsOnly = false,
  isRowMissing,
}: Props) => {
  const { lang, formatMessage } = useLocale()
  if (field.fieldType === FieldTypesEnum.MESSAGE) {
    return (
      <Box marginTop={2} paddingLeft={1}>
        <MessageWithLink item={field} linkVariant="text" />
      </Box>
    )
  }
  const items =
    field.values?.flatMap((value, index) =>
      value != null && (valueIndex === undefined || valueIndex === index)
        ? [{ value, index }]
        : [],
    ) ?? []
  const populated = items.some(({ value }) => value.displayMetadata != null)
  const information = field.fieldType !== FieldTypesEnum.APPLICANT &&
    field.informationText?.[lang]?.trim() && (
      <Box marginTop={2} paddingLeft={1}>
        <FieldInformation
          item={field}
          informationOnly
          requiredColor={requiredMissing ? 'red600' : 'black'}
        />
      </Box>
    )

  if (field.fieldType === FieldTypesEnum.CHECKBOX) {
    const options = field.fieldSettings?.isCheckboxGroup
      ? (field.list ?? []).filter((option) => option != null)
      : []
    const list = options.length > 0 || populated
    const rows =
      options.length > 0
        ? options.map((option, index) => ({
            index,
            label: option.label,
            subLabel: option.subLabel,
            providerMetadata: undefined,
            required: option.isRequired,
          }))
        : populated
        ? items.map(({ value, index }) => ({
            index,
            label: value.displayMetadata?.label ?? field.name,
            subLabel: value.displayMetadata?.subLabel,
            providerMetadata: value.displayMetadata,
            required: value.displayMetadata?.isRequired,
          }))
        : [
            {
              index: valueIndex ?? 0,
              label: field.name,
              subLabel: field.fieldSettings?.subLabel,
              providerMetadata: undefined,
              required: field.isRequired,
            },
          ]
    const specificRequired = rows.some((row) => row.required)
    return (
      <>
        {information}
        {list && field.name?.[lang] && (
          <Box marginTop={1} paddingLeft={1}>
            <Text variant="h4" as="h5">
              {renderInformationText(field.name[lang])}
              {field.isRequired &&
                !specificRequired &&
                !requiredMissing &&
                requiredStar}
            </Text>
          </Box>
        )}
        {rows.map((row) => {
          const { index, label, subLabel, required, providerMetadata } = row
          const checked = field.values?.[index]?.json?.checkboxValue === true
          const missing =
            requiredMissing && !checked && (!specificRequired || !!required)
          const caption = label?.[lang] || label?.is || label?.en || ''
          return (
            <AnswerBox key={index}>
              <Text fontWeight="semiBold">
                {providerMetadata?.label
                  ? caption
                  : renderInformationText(caption)}
                {required && !missing && requiredStar}
                {!list && required && missing && (
                  <Text as="span" color="red600">
                    {'\u00a0*'}
                  </Text>
                )}
              </Text>
              {subLabel?.[lang] && (
                <Text variant="small">
                  {providerMetadata?.subLabel
                    ? subLabel[lang]
                    : renderInformationText(subLabel[lang])}
                </Text>
              )}
              <CheckboxAnswer checked={checked} missing={missing} />
              {missing && specificRequired && (
                <Box marginLeft={2}>
                  <Text color="red600">{formatMessage(m.missingValue)}</Text>
                </Box>
              )}
            </AnswerBox>
          )
        })}
        {requiredMissing && !specificRequired && (
          <Text color="red600">{formatMessage(m.missingValue)}</Text>
        )}
      </>
    )
  }

  const FieldComponent =
    FIELD_COMPONENT_MAP[field.fieldType as keyof typeof FIELD_COMPONENT_MAP] ??
    DefaultDisplay
  const formattedField =
    FieldComponent === ApplicantDisplay || FieldComponent === NationalIdDisplay
      ? withFormattedIds(field)
      : field
  const rows = populated ? items.map(({ index }) => index) : [valueIndex ?? 0]

  return (
    <>
      {information}
      {rows.map((index) => {
        const item = populated
          ? populatedItemField(formattedField, index)
          : formattedField
        const value = field.values?.[index]
        const role =
          isParties && field.fieldType === FieldTypesEnum.APPLICANT
            ? partyRole(value?.json, field.fieldSettings?.applicantType, lang)
            : ''
        const file = field.fieldType === FieldTypesEnum.FILE
        const labelsOnly =
          applicantLabelsOnly && field.fieldType === FieldTypesEnum.APPLICANT
        const missing =
          file && populated
            ? Boolean(field.isRequired) && hasError(field, index)
            : populated && isRowMissing
            ? isRowMissing(index)
            : requiredMissing
        const labelSuffix = item.isRequired && !missing && requiredStar
        const hasAnswer = Object.entries(value?.json ?? {}).some(
          ([key, entry]) =>
            key !== '__typename' &&
            entry != null &&
            String(entry).trim() !== '',
        )
        if (
          !labelsOnly &&
          !hasAnswer &&
          !missing &&
          field.fieldType !== FieldTypesEnum.FAMILY
        ) {
          return (
            <AnswerBox key={value?.id ?? index}>
              <Text fontWeight="semiBold">
                {role || item.name?.[lang]}
                {labelSuffix}
              </Text>
              <Box marginLeft={2}>
                <Text color="dark400">
                  {lang === 'is' ? 'Ekkert svar skráð' : 'No answer provided'}
                </Text>
              </Box>
            </AnswerBox>
          )
        }
        const details = (
          <FieldComponent
            compactAssetRows
            labelsOnly={labelsOnly}
            labelSuffix={labelSuffix}
            item={file ? { ...item, values: value ? [value] : [] } : item}
            valueIndex={index}
            requiredMissing={missing}
          />
        )
        return (
          <AnswerBox key={value?.id ?? index}>
            {role && <Text fontWeight="semiBold">{role}</Text>}
            {field.fieldType === FieldTypesEnum.APPLICANT ? (
              <Box marginLeft={2}>{details}</Box>
            ) : (
              details
            )}
          </AnswerBox>
        )
      })}
    </>
  )
}
