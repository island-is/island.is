import { BadGatewayException } from '@nestjs/common'
import { FieldTypesEnum } from '@island.is/form-system/shared'
import { z } from 'zod'
import { ValueTypeFactory } from '../../dataTypes/valueTypes/valueType.factory'

const language = z.object({
  is: z.string().max(4000).default(''),
  en: z.string().max(4000).default(''),
})

const metadata = z.object({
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
    checkboxValue: z.boolean().optional(),
    propertyNumber: z
      .string()
      .regex(/^\d{7}$/)
      .optional(),
    address: z.string().max(255).optional(),
    postalCode: z.string().max(255).optional(),
    municipality: z.string().max(255).optional(),
    registrationNumber: z.string().max(255).optional(),
    model: z.string().max(255).optional(),
    color: language.optional(),
    label: language.optional(),
    value: z.string().trim().min(1).max(4000).optional(),
  })
  .strict()

const response = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('value'), value: scalarValue }),
  z.object({
    kind: z.literal('items'),
    items: z.array(
      z
        .object({
          value: scalarValue.default({}),
          displayMetadata: metadata.default({}),
        })
        .strict(),
    ),
  }),
])

export function getLocalPopulationMock(
  fieldType: string,
): z.input<typeof response> | undefined {
  if (
    process.env.NODE_ENV !== 'development' ||
    (process.env.name && process.env.name !== 'local')
  ) {
    return undefined
  }

  switch (fieldType) {
    case FieldTypesEnum.NATIONAL_ID:
      return {
        kind: 'value',
        value: { nationalId: '0101302399', name: 'Dæmi Dæmason' },
      }
    case FieldTypesEnum.ASSETS:
      return {
        kind: 'items',
        items: [
          {
            value: {
              propertyNumber: '1234567',
              address: 'Dæmigata 1',
              postalCode: '101',
              municipality: 'Reykjavík',
            },
            displayMetadata: {
              label: { is: 'Fasteign 1', en: 'Property 1' },
            },
          },
          {
            value: {
              propertyNumber: '1234568',
              address: 'Dæmigata 2',
              postalCode: '200',
              municipality: 'Kópavogur',
            },
            displayMetadata: {
              label: { is: 'Fasteign 2', en: 'Property 2' },
            },
          },
        ],
      }
    case FieldTypesEnum.CHECKBOX:
      return {
        kind: 'items',
        items: Array.from({ length: 6 }, (_, index) => {
          const number = index + 1
          return {
            value: {
              checkboxValue: false,
              value: `option-${number}`,
              label: { is: `Valkostur ${number}`, en: `Option ${number}` },
            },
            displayMetadata: {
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
      return {
        kind: 'items',
        items: Array.from({ length: 3 }, (_, index) => {
          const number = index + 1
          return {
            value: {
              value: `option-${number}`,
              label: { is: `Valkostur ${number}`, en: `Option ${number}` },
            },
          }
        }),
      }
    case FieldTypesEnum.FILE:
      return {
        kind: 'items',
        items: [
          {
            value: { value: 'proof-of-identity' },
            displayMetadata: {
              label: { is: 'Skilríki', en: 'Proof of identity' },
            },
          },
          {
            value: { value: 'supporting-document' },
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
  [FieldTypesEnum.MESSAGE]: 'text',
  [FieldTypesEnum.CHECKBOX]: 'checkboxValue',
  [FieldTypesEnum.DROPDOWN_LIST]: 'value',
  [FieldTypesEnum.ASSETS]: 'propertyNumber',
  [FieldTypesEnum.FILE]: null,
}

export function parsePopulation(
  data: unknown,
  fieldType: string,
  transientOptions = false,
) {
  const parsed = response.safeParse(data)
  const requiredKey = requiredKeys[fieldType]
  const valueKeys = ValueTypeFactory.getKeys(fieldType)
  if (
    !parsed.success ||
    requiredKey === undefined ||
    !valueKeys ||
    (parsed.data.kind === 'items' &&
      !transientOptions &&
      parsed.data.items.length > 50)
  ) {
    throw new BadGatewayException('Invalid POPULATE response')
  }
  const result = parsed.data
  if (
    result.kind === 'value' &&
    (fieldType === FieldTypesEnum.FILE || fieldType === FieldTypesEnum.MESSAGE)
  ) {
    throw new BadGatewayException(
      'This field requires a POPULATE items response',
    )
  }
  const values =
    result.kind === 'value'
      ? [result.value]
      : result.items.map((item) => item.value)
  // Upload slots accept a value but never provider-supplied storage keys.
  const keys = new Set<string>(
    fieldType === FieldTypesEnum.FILE
      ? valueKeys.filter((key) => key !== 's3Key')
      : valueKeys,
  )
  if (
    values.some(
      (item) =>
        (requiredKey !== null && item[requiredKey] === undefined) ||
        Object.keys(item).some((key) => !keys.has(key)),
    )
  ) {
    throw new BadGatewayException('POPULATE value does not match field type')
  }
  return result
}
