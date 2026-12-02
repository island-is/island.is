import { BadGatewayException } from '@nestjs/common'
import { FieldTypesEnum } from '@island.is/form-system/shared'
import { z } from 'zod'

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
    text: z.string().trim().min(1).max(4000).optional(),
    checkboxValue: z.boolean().optional(),
    propertyNumber: z
      .string()
      .regex(/^\d{7}$/)
      .optional(),
    address: z.string().max(255).optional(),
  })
  .strict()

const response = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('value'), value: scalarValue }),
  z.object({
    kind: z.literal('items'),
    items: z
      .array(
        z
          .object({
            value: scalarValue.default({}),
            displayMetadata: metadata.default({}),
          })
          .strict(),
      )
      .max(50),
  }),
])

const allowedKeys: Partial<
  Record<string, (keyof z.infer<typeof scalarValue>)[]>
> = {
  [FieldTypesEnum.NATIONAL_ID]: ['nationalId'],
  [FieldTypesEnum.TEXTBOX]: ['text'],
  [FieldTypesEnum.MESSAGE]: ['text'],
  [FieldTypesEnum.CHECKBOX]: ['checkboxValue'],
  [FieldTypesEnum.ASSETS]: ['propertyNumber', 'address'],
  [FieldTypesEnum.FILE]: [],
}

export function parsePopulation(data: unknown, fieldType: string) {
  const parsed = response.safeParse(data)
  const keys = allowedKeys[fieldType]
  if (!parsed.success || !keys) {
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
  const [requiredKey] = keys
  if (
    values.some(
      (item) =>
        (requiredKey !== undefined && item[requiredKey] === undefined) ||
        Object.keys(item).some(
          (key) => !keys.some((allowed) => allowed === key),
        ),
    )
  ) {
    throw new BadGatewayException('POPULATE value does not match field type')
  }
  return result
}
