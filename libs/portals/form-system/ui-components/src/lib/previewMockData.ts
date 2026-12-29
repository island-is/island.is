import type {
  FormSystemField,
  FormSystemPopulationOption,
} from '@island.is/api/schema'
import {
  FamilyTypes,
  hasCurrencyValue,
  hasEmailValue,
  hasPhoneNumberValue,
  hasNumberValue,
  hasNationalIdValue,
  hasRealEstateValue,
  hasVehicleValue,
  isRealEstateField,
  isVehicleField,
  supportsPopulation,
  usesTransientPopulationOptions,
} from '@island.is/form-system/shared'
import { FieldTypesEnum } from './enums'
import { getCheckboxGroupValues } from './getCheckboxGroupValues'

export const previewMockData = {
  [FieldTypesEnum.BANK_ACCOUNT]: {
    bankAccount: '0000-00-000000',
  },
  [FieldTypesEnum.REGISTRATION]: {
    participants: [
      { nationalId: '0101300180', name: 'Þátttakandi 1 (mock)' },
      { nationalId: '0101300188', name: 'Þátttakandi 2 (mock)' },
      { nationalId: '0101300189', name: 'Þátttakandi 3 (mock)' },
      { nationalId: '0101300260', name: 'Þátttakandi 4 (mock)' },
      { nationalId: '0101300268', name: 'Þátttakandi 5 (mock)' },
      { nationalId: '0101300269', name: 'Þátttakandi 6 (mock)' },
      { nationalId: '0101300340', name: 'Þátttakandi 7 (mock)' },
      { nationalId: '0101300348', name: 'Þátttakandi 8 (mock)' },
    ],
  },
  [FieldTypesEnum.FAMILY]: {
    [FamilyTypes.CHILD]: {
      formSystemCustodyChildren: [
        {
          nationalId: '0101212989',
          fullName: 'Barn í forsjá 1 (mock)',
        },
        {
          nationalId: '0101222989',
          fullName: 'Barn í forsjá 2 (mock)',
        },
      ],
    },
  },
}

const previewPopulationMockData: Partial<
  Record<FieldTypesEnum, FormSystemPopulationOption[]>
> = {
  [FieldTypesEnum.NATIONAL_ID]: [
    { json: { nationalId: '0101302399', name: 'Dæmi Dæmason' } },
  ],
  [FieldTypesEnum.TEXTBOX]: [{ json: { text: 'Sýnigögn úr þjónustu (mock)' } }],
  [FieldTypesEnum.ISK_NUMBERBOX]: [{ json: { iskNumber: '125.000' } }],
  [FieldTypesEnum.EMAIL]: [{ json: { email: 'demo@example.com' } }],
  [FieldTypesEnum.PHONE_NUMBER]: [{ json: { phoneNumber: '+3545812345' } }],
  [FieldTypesEnum.NUMBERBOX]: [{ json: { number: 125 } }],
  [FieldTypesEnum.MESSAGE]: [
    { json: { text: 'Þetta eru sýniskilaboð úr þjónustu (mock).' } },
  ],
  [FieldTypesEnum.CHECKBOX]: Array.from({ length: 6 }, (_, index) => {
    const number = index + 1
    const label = { is: `Valkostur ${number}`, en: `Option ${number}` }
    return {
      json: { checkboxValue: false, value: `option-${number}` },
      displayMetadata: {
        isRequired: index === 0,
        label,
        subLabel: {
          is: `Lýsing á valkosti ${number}`,
          en: `Description of option ${number}`,
        },
        tooltip: {
          is: `Veldu til að virkja valkost ${number}.`,
          en: `Select to enable option ${number}.`,
        },
      },
    }
  }),
  [FieldTypesEnum.DROPDOWN_LIST]: Array.from({ length: 3 }, (_, index) => ({
    isSelected: index === 0,
    json: {
      value: `option-${index + 1}`,
      label: { is: `Valkostur ${index + 1}`, en: `Option ${index + 1}` },
    },
  })),
  [FieldTypesEnum.RADIO_BUTTONS]: Array.from({ length: 3 }, (_, index) => ({
    isSelected: index === 0,
    ...(index === 0 && {
      displayMetadata: {
        tooltip: {
          is: 'Nánari upplýsingar um valkost 1.',
          en: 'More information about option 1.',
        },
      },
    }),
    json: {
      value: `option-${index + 1}`,
      label: { is: `Valkostur ${index + 1}`, en: `Option ${index + 1}` },
    },
  })),
  [FieldTypesEnum.FILE]: [
    {
      json: {
        value: 'proof-of-identity',
      },
      displayMetadata: {
        label: { is: 'Skilríki (mock)', en: 'Proof of identity (mock)' },
      },
    },
    {
      json: {
        value: 'supporting-document',
      },
      displayMetadata: {
        label: { is: 'Fylgiskjal (mock)', en: 'Supporting document (mock)' },
      },
    },
  ],
  [FieldTypesEnum.ASSETS]: [
    {
      json: {
        propertyNumber: '1234567',
        address: 'Dæmigata 1',
        postalCode: '101',
        municipality: 'Reykjavík',
      },
    },
    {
      json: {
        propertyNumber: '1234568',
        address: 'Dæmigata 2',
        postalCode: '200',
        municipality: 'Kópavogur',
      },
    },
  ],
}

const previewVehiclePopulationMockData: FormSystemPopulationOption[] = [
  {
    json: {
      registrationNumber: 'AB123',
      model: 'Toyota Corolla',
      color: { is: 'Blár', en: 'Blue' },
    },
  },
  {
    json: {
      registrationNumber: 'CD456',
      model: 'Volvo XC60',
      color: { is: 'Grár', en: 'Grey' },
    },
  },
]

export const getPreviewPopulationOptions = (
  field: FormSystemField,
): FormSystemPopulationOption[] | undefined =>
  field.fieldSettings?.shouldPopulate &&
  supportsPopulation(field) &&
  field.fieldType
    ? isVehicleField(field)
      ? previewVehiclePopulationMockData
      : previewPopulationMockData[
          field.fieldType as keyof typeof previewPopulationMockData
        ]
    : undefined

export const getPreviewPopulatedField = (
  field: FormSystemField,
): FormSystemField => {
  if (field.fieldSettings?.isCheckboxGroup) {
    return {
      ...field,
      isPartOfMultiset: false,
      values: getCheckboxGroupValues(field),
    }
  }
  const options = getPreviewPopulationOptions(field)
  if (!options) return field

  if (
    field.values?.some((value) =>
      usesTransientPopulationOptions(field)
        ? Boolean(
            value?.json?.value ||
              value?.json?.propertyNumber ||
              value?.json?.registrationNumber,
          )
        : field.fieldType === FieldTypesEnum.NATIONAL_ID
        ? hasNationalIdValue(value?.json)
        : field.fieldType === FieldTypesEnum.ISK_NUMBERBOX
        ? hasCurrencyValue(value?.json)
        : field.fieldType === FieldTypesEnum.EMAIL
        ? hasEmailValue(value?.json)
        : field.fieldType === FieldTypesEnum.PHONE_NUMBER
        ? hasPhoneNumberValue(value?.json)
        : field.fieldType === FieldTypesEnum.NUMBERBOX
        ? hasNumberValue(value?.json)
        : field.fieldType === FieldTypesEnum.TEXTBOX
        ? Boolean(value?.json?.text?.trim() || value?.displayMetadata)
        : field.fieldType === FieldTypesEnum.CHECKBOX
        ? value?.json?.checkboxValue != null || Boolean(value?.displayMetadata)
        : isRealEstateField(field)
        ? hasRealEstateValue(value?.json)
        : isVehicleField(field)
        ? hasVehicleValue(value?.json)
        : Boolean(value?.displayMetadata),
    )
  ) {
    return field
  }

  const items = usesTransientPopulationOptions(field)
    ? options.filter((option) => option.isSelected)
    : options
  return {
    ...field,
    values: items.map((option, index) => ({
      ...field.values?.[index],
      id: field.values?.[index]?.id ?? `preview-${field.id}-${index}`,
      order: index,
      json: { ...field.values?.[index]?.json, ...option.json },
      displayMetadata: option.displayMetadata ?? {},
    })),
  }
}
