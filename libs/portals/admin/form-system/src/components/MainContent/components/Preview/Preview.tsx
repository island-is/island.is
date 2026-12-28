import { FormSystemField } from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import {
  supportsMultisetPopulation,
  usesTransientPopulationOptions,
} from '@island.is/form-system/shared'
import {
  Action,
  ApplicationState,
  Asset,
  Banknumber,
  Checkbox,
  CheckboxListError,
  CurrencyField,
  CurrencySumField,
  DatePicker,
  Email,
  Family,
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
  getPreviewPopulatedField,
  getPreviewPopulationOptions,
  populatedItemField,
} from '@island.is/form-system/ui'
import { Box, Text, Tooltip } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import {
  Dispatch,
  ElementType,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { PreviewApplicant } from '../PreviewStepOrGroup/components/PreviewSections'
import { updatePreviewFields } from '../PreviewStepOrGroup/previewState'

interface Props {
  data: FormSystemField
  screenOrSection?: boolean
  valueIndex?: number
  groupNumber?: number
  isMultisetItem?: boolean
  populationEnabled?: boolean
  dispatch?: Dispatch<Action>
  state?: Pick<ApplicationState, 'currentScreen'>
}

const fieldComponents = {
  [FieldTypesEnum.APPLICANT]: PreviewApplicant,
  [FieldTypesEnum.MESSAGE]: MessageWithLink,
  [FieldTypesEnum.BANK_ACCOUNT]: Banknumber,
  [FieldTypesEnum.EMAIL]: Email,
  [FieldTypesEnum.DATE_PICKER]: DatePicker,
  [FieldTypesEnum.NATIONAL_ID]: NationalId,
  [FieldTypesEnum.FILE]: FileUpload,
  [FieldTypesEnum.TEXTBOX]: TextInput,
  [FieldTypesEnum.NUMBERBOX]: NumberInput,
  [FieldTypesEnum.DROPDOWN_LIST]: List,
  [FieldTypesEnum.RADIO_BUTTONS]: Radio,
  [FieldTypesEnum.ISK_NUMBERBOX]: CurrencyField,
  [FieldTypesEnum.CHECKBOX]: Checkbox,
  [FieldTypesEnum.PHONE_NUMBER]: PhoneNumber,
  [FieldTypesEnum.TIME_INPUT]: TimeInput,
  [FieldTypesEnum.PROPERTY_NUMBER]: PropertyNumber,
  [FieldTypesEnum.PAYMENT_QUANTITY]: PaymentQuantity,
  [FieldTypesEnum.ISK_SUMBOX]: CurrencySumField,
  [FieldTypesEnum.ASSETS]: Asset,
  [FieldTypesEnum.FAMILY]: Family,
  [FieldTypesEnum.REGISTRATION]: Registration,
}

const previewConfigurationChanged = (
  previous: FormSystemField,
  next: FormSystemField,
) =>
  previous.id !== next.id ||
  Boolean(previous.fieldSettings?.isCheckboxGroup) !==
    Boolean(next.fieldSettings?.isCheckboxGroup) ||
  (next.fieldType === FieldTypesEnum.CHECKBOX &&
    next.fieldSettings?.isCheckboxGroup &&
    JSON.stringify(previous.list?.map((option) => option?.id) ?? []) !==
      JSON.stringify(next.list?.map((option) => option?.id) ?? [])) ||
  getPreviewPopulationOptions(previous) !== getPreviewPopulationOptions(next) ||
  usesTransientPopulationOptions(previous) !==
    usesTransientPopulationOptions(next)

const updateSingleFieldPreview = (
  fields: FormSystemField[],
  action: Action,
): FormSystemField[] => {
  if (action.type !== 'SYNC_PREVIEW_CONFIGURATION') {
    return updatePreviewFields(fields, action)
  }
  const next = action.payload.data
  return [
    previewConfigurationChanged(fields[0], next)
      ? getPreviewPopulatedField(next)
      : { ...next, values: fields[0].values },
  ]
}

export const Preview = ({
  data,
  screenOrSection,
  valueIndex = 0,
  groupNumber,
  isMultisetItem = false,
  populationEnabled = true,
  dispatch,
  state,
}: Props) => {
  const methods = useForm()
  const { lang } = useLocale()
  const configuration = useMemo(
    () =>
      populationEnabled && (!isMultisetItem || supportsMultisetPopulation(data))
        ? data
        : {
            ...data,
            fieldSettings: { ...data.fieldSettings, shouldPopulate: false },
          },
    [data, populationEnabled, isMultisetItem],
  )
  const [previewFields, previewDispatch] = useReducer(
    updateSingleFieldPreview,
    configuration,
    (initial) => [getPreviewPopulatedField(initial)],
  )
  const previousConfiguration = useRef(configuration)
  useEffect(() => {
    if (!dispatch) {
      if (
        previewConfigurationChanged(
          previousConfiguration.current,
          configuration,
        )
      ) {
        methods.reset({})
      }
      previewDispatch({
        type: 'SYNC_PREVIEW_CONFIGURATION',
        payload: { data: configuration },
      })
    }
    previousConfiguration.current = configuration
  }, [configuration, dispatch, methods])
  const previewItem = dispatch ? configuration : previewFields[0]
  const populationOptions = getPreviewPopulationOptions(previewItem)
  const isPopulated =
    Boolean(populationOptions) &&
    !usesTransientPopulationOptions(previewItem) &&
    Boolean(previewItem.values?.some((value) => value?.displayMetadata))
  const previewState = populationOptions
    ? { ...state, populatedOptions: { [previewItem.id]: populationOptions } }
    : state
  const FieldComponent = data.fieldType
    ? (fieldComponents[
        data.fieldType as keyof typeof fieldComponents
      ] as ElementType)
    : undefined
  const fieldContent = FieldComponent ? (
    <>
      {groupNumber !== undefined && (
        <Box marginBottom={1}>
          <Text variant="h4">{groupNumber}.</Text>
        </Box>
      )}
      {!(isPopulated && data.fieldType === FieldTypesEnum.MESSAGE) && (
        <FieldInformation
          item={previewItem}
          informationOnly={isPopulated}
          showName={isPopulated && data.fieldType === FieldTypesEnum.CHECKBOX}
        />
      )}
      {isPopulated ? (
        (previewItem.values ?? []).flatMap((value, index) => {
          if (!value || (isMultisetItem && index !== valueIndex)) return []
          const item = populatedItemField(previewItem, index)
          const subLabel = item.fieldSettings?.subLabel?.[lang]
          const tooltip = item.tooltip?.[lang]
          const showTooltip =
            data.fieldType === FieldTypesEnum.ISK_NUMBERBOX ||
            data.fieldType === FieldTypesEnum.FILE ||
            data.fieldType === FieldTypesEnum.MESSAGE ||
            data.fieldType === FieldTypesEnum.ASSETS
          return [
            <Box key={value.id ?? index} marginBottom={2}>
              <FieldComponent
                item={item}
                valueIndex={index}
                lang={lang}
                dispatch={dispatch ?? previewDispatch}
                state={previewState}
                isPreview
              >
                {data.fieldType === FieldTypesEnum.MESSAGE ? (
                  <>
                    {item.name?.[lang] && (
                      <Text fontWeight="semiBold">{item.name[lang]}</Text>
                    )}
                    <Text whiteSpace="breakSpaces">{value.json?.text}</Text>
                  </>
                ) : undefined}
              </FieldComponent>
              {subLabel && data.fieldType !== FieldTypesEnum.CHECKBOX && (
                <Text variant="small">{subLabel}</Text>
              )}
              {showTooltip && tooltip && <Tooltip text={tooltip} />}
            </Box>,
          ]
        })
      ) : (
        <FieldComponent
          item={previewItem}
          valueIndex={valueIndex}
          lang={lang}
          dispatch={dispatch ?? previewDispatch}
          state={previewState}
          isPreview
        />
      )}
      {data.fieldType === FieldTypesEnum.CHECKBOX &&
        !previewItem.fieldSettings?.isCheckboxGroup && (
          <CheckboxListError item={previewItem} />
        )}
    </>
  ) : null

  if (screenOrSection) {
    if (data.fieldType === FieldTypesEnum.APPLICANT) return fieldContent
    return <Box marginTop={4}>{fieldContent}</Box>
  }

  return (
    <FormProvider {...methods}>
      <Box padding={2}>{fieldContent}</Box>
    </FormProvider>
  )
}
