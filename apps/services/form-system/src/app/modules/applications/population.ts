import { BadGatewayException } from '@nestjs/common'
import { AssetTypes, FieldTypesEnum } from '@island.is/form-system/shared'
import { z } from 'zod'
import { ValueTypeFactory } from '../../dataTypes/valueTypes/valueType.factory'

const language = z.object({
  is: z.string().max(4000).default(''),
  en: z.string().max(4000).default(''),
})

const metadata = z.object({
  isRequired: z.boolean().optional(),
  label: language.optional(),
  subLabel: language.optional(),
  tooltip: language.optional(),
})

const scalarValue = z
  .object({
    nationalId: z
      .string()
      .regex(/^\d{10}$/)
      .optional(),
    name: z.string().trim().min(1).max(255).optional(),
    text: z.string().trim().min(1).max(4000).optional(),
    email: z
      .string()
      .trim()
      .max(255)
      .regex(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)
      .optional(),
    phoneNumber: z
      .string()
      .trim()
      .regex(/^[0-9+\-() ]{7,20}$/)
      .regex(/\d/)
      .optional(),
    number: z.number().finite().optional(),
    checkboxValue: z.boolean().optional(),
    iskNumber: z
      .string()
      .max(255)
      .regex(/^-?\d{1,3}(\.\d{3})*$/)
      .optional(),
    propertyNumber: z
      .string()
      .regex(/^\d{7}$/)
      .optional(),
    address: z.string().max(255).optional(),
    postalCode: z.string().max(255).optional(),
    municipality: z.string().max(255).optional(),
    registrationNumber: z.string().trim().min(1).max(255).optional(),
    model: z.string().max(255).optional(),
    color: language.optional(),
    label: language.optional(),
    value: z.string().trim().min(1).max(4000).optional(),
  })
  .strict()

const response = z
  .object({
    items: z.array(
      z
        .object({
          value: scalarValue.default({}),
          displayMetadata: metadata.default({}),
          isSelected: z.boolean().optional(),
        })
        .strict(),
    ),
  })
  .strict()

export function getLocalPopulationMock(
  fieldType: string,
  isTest: boolean,
  assetType?: string | null,
): z.input<typeof response> | undefined {
  if (
    isTest !== true ||
    process.env.NODE_ENV !== 'development' ||
    (process.env.name && process.env.name !== 'local')
  ) {
    return undefined
  }

  return getPopulationMock(fieldType, assetType)
}

export function getPopulationMock(
  fieldType: string,
  assetType?: string | null,
): z.input<typeof response> | undefined {
  switch (fieldType) {
    case FieldTypesEnum.NATIONAL_ID:
      return {
        items: [{ value: { nationalId: '0101302399', name: 'Dæmi Dæmason' } }],
      }
    case FieldTypesEnum.MESSAGE:
      return {
        items: [{ value: { text: 'Þetta eru sýniskilaboð.' } }],
      }
    case FieldTypesEnum.ISK_NUMBERBOX:
      return {
        items: [{ value: { iskNumber: '125.000' } }],
      }
    case FieldTypesEnum.EMAIL:
      return {
        items: [{ value: { email: 'demo@example.com' } }],
      }
    case FieldTypesEnum.PHONE_NUMBER:
      return {
        items: [{ value: { phoneNumber: '+3545812345' } }],
      }
    case FieldTypesEnum.NUMBERBOX:
      return {
        items: [{ value: { number: 125 } }],
      }
    case FieldTypesEnum.ASSETS:
      if (assetType === AssetTypes.VEHICLE) {
        return {
          items: [
            {
              value: {
                registrationNumber: 'AB123',
                model: 'Toyota Corolla',
                color: { is: 'Blár', en: 'Blue' },
              },
            },
            {
              value: {
                registrationNumber: 'CD456',
                model: 'Volvo XC60',
                color: { is: 'Grár', en: 'Grey' },
              },
            },
          ],
        }
      }
      return {
        items: [
          {
            value: {
              propertyNumber: '1234567',
              address: 'Dæmigata 1',
              postalCode: '101',
              municipality: 'Reykjavík',
            },
          },
          {
            value: {
              propertyNumber: '1234568',
              address: 'Dæmigata 2',
              postalCode: '200',
              municipality: 'Kópavogur',
            },
          },
        ],
      }
    case FieldTypesEnum.CHECKBOX:
      return {
        items: Array.from({ length: 6 }, (_, index) => {
          const number = index + 1
          return {
            value: {
              checkboxValue: false,
              value: `option-${number}`,
            },
            displayMetadata: {
              isRequired: index === 0,
              label: { is: `Valkostur ${number}`, en: `Option ${number}` },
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
      }
    case FieldTypesEnum.DROPDOWN_LIST:
    case FieldTypesEnum.RADIO_BUTTONS:
      return {
        items: Array.from({ length: 3 }, (_, index) => {
          const number = index + 1
          return {
            ...(index === 0 && { isSelected: true }),
            ...(fieldType === FieldTypesEnum.RADIO_BUTTONS &&
              index === 0 && {
                displayMetadata: {
                  tooltip: {
                    is: 'Nánari upplýsingar um valkost 1.',
                    en: 'More information about option 1.',
                  },
                },
              }),
            value: {
              value: `option-${number}`,
              label: { is: `Valkostur ${number}`, en: `Option ${number}` },
            },
          }
        }),
      }
    case FieldTypesEnum.FILE:
      return {
        items: [
          {
            value: {
              value: 'proof-of-identity',
            },
            displayMetadata: {
              label: { is: 'Skilríki', en: 'Proof of identity' },
            },
          },
          {
            value: {
              value: 'supporting-document',
            },
            displayMetadata: {
              label: { is: 'Fylgiskjal', en: 'Supporting document' },
            },
          },
        ],
      }
    default:
      return undefined
  }
}

const requiredKeys: Partial<
  Record<string, keyof z.infer<typeof scalarValue> | null>
> = {
  [FieldTypesEnum.NATIONAL_ID]: 'nationalId',
  [FieldTypesEnum.TEXTBOX]: 'text',
  [FieldTypesEnum.ISK_NUMBERBOX]: 'iskNumber',
  [FieldTypesEnum.EMAIL]: 'email',
  [FieldTypesEnum.PHONE_NUMBER]: 'phoneNumber',
  [FieldTypesEnum.NUMBERBOX]: 'number',
  [FieldTypesEnum.MESSAGE]: 'text',
  [FieldTypesEnum.CHECKBOX]: 'checkboxValue',
  [FieldTypesEnum.DROPDOWN_LIST]: 'value',
  [FieldTypesEnum.RADIO_BUTTONS]: 'value',
  [FieldTypesEnum.ASSETS]: 'propertyNumber',
  [FieldTypesEnum.FILE]: null,
}

export function parsePopulation(
  data: unknown,
  fieldType: string,
  assetType?: string | null,
) {
  const parsed = response.safeParse(data)
  const requiredKey =
    fieldType === FieldTypesEnum.ASSETS && assetType === AssetTypes.VEHICLE
      ? 'registrationNumber'
      : requiredKeys[fieldType]
  const valueKeys = ValueTypeFactory.getKeys(
    fieldType,
    fieldType === FieldTypesEnum.ASSETS && assetType === AssetTypes.VEHICLE
      ? { assetType }
      : undefined,
  )
  if (!parsed.success || requiredKey === undefined || !valueKeys) {
    throw new BadGatewayException('Invalid POPULATE response')
  }
  // Upload slots accept a value but never provider-supplied storage keys.
  const keys = new Set<string>(
    fieldType === FieldTypesEnum.FILE
      ? valueKeys.filter((key) => key !== 's3Key')
      : valueKeys,
  )
  if (
    parsed.data.items.some(
      ({ value, isSelected, displayMetadata }) =>
        (requiredKey !== null && value[requiredKey] === undefined) ||
        (displayMetadata.isRequired !== undefined &&
          fieldType !== FieldTypesEnum.CHECKBOX) ||
        (isSelected !== undefined &&
          fieldType !== FieldTypesEnum.DROPDOWN_LIST &&
          fieldType !== FieldTypesEnum.RADIO_BUTTONS) ||
        Object.keys(value).some((key) => !keys.has(key)),
    )
  ) {
    throw new BadGatewayException('POPULATE value does not match field type')
  }
  if (
    fieldType === FieldTypesEnum.RADIO_BUTTONS &&
    (parsed.data.items.filter((item) => item.isSelected).length > 1 ||
      new Set(parsed.data.items.map((item) => item.value.value)).size !==
        parsed.data.items.length)
  ) {
    throw new BadGatewayException('Invalid POPULATE radio options')
  }
  return parsed.data
}
