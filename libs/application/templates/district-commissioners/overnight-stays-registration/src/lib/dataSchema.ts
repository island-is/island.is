import { z } from 'zod'
import { applicationMessages as m } from './messages'

const isValidAdvertisementUrl = (value: string) => {
  try {
    const url = new URL(value.trim())
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Every rendered amount field registers a key in the map, so a blank value means the
 * user left it empty. Zero is a legitimate income, hence only negatives are rejected.
 * `null` is a cleared amount (`clearAmounts()`). It is accepted because its month or
 * visit may since have been removed, leaving no field to fix it; a submit still
 * requires an amount for every month or visit (`getSubmissionIssue()`).
 */
const amountRecordSchema = z
  .record(
    z.string(),
    z.union([z.string(), z.number(), z.null()]).superRefine((value, ctx) => {
      if (value === null) {
        return
      }

      const normalized =
        typeof value === 'number' ? String(value) : value.trim()

      if (normalized.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          params: m.pricingAmountRequired,
        })
        return
      }

      const amount = Number(normalized.replace(/[^\d-]/g, ''))

      if (!Number.isFinite(amount) || amount < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          params: m.pricingAmountInvalid,
        })
      }
    }),
  )
  .default({})

const pricingSchema = z.preprocess(
  (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return value
    }

    const pricing = value as Record<string, unknown>

    return pricing.method === 'perVisit'
      ? { ...pricing, monthlyAmounts: {} }
      : { ...pricing, perVisitAmounts: {} }
  },
  z
    .object({
      method: z.enum(['monthly', 'perVisit']).default('monthly'),
      monthlyAmounts: amountRecordSchema,
      perVisitAmounts: amountRecordSchema,
    })
    .default({
      method: 'monthly',
      monthlyAmounts: {},
      perVisitAmounts: {},
    }),
)

export const dataSchema = z.object({
  approveExternalData: z.boolean().refine((v) => v),
  year: z
    .string()
    .refine((v) => v.length > 0, { params: m.yearRequired })
    .optional(),
  homeLodgingId: z
    .string()
    .refine((v) => v.length > 0, { params: m.homeLodgingSchemaRequired })
    .optional(),
  applicant: z
    .object({
      name: z.string().optional(),
      nationalId: z.string().optional(),
      address: z.string().optional(),
      email: z.string().email().or(z.literal('')).optional(),
      phoneNumber: z.string().optional(),
    })
    .optional(),
  advertisements: z.preprocess(
    (value) => (value === '' ? [] : value),
    z
      .array(
        z.object({
          url: z.string().superRefine((value, ctx) => {
            if (value.trim().length === 0) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                params: m.advertisementRequired,
              })
              return
            }

            if (!isValidAdvertisementUrl(value)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                params: m.advertisementInvalidUrl,
              })
            }
          }),
        }),
      )
      .optional(),
  ),
  noActiveAdvertisement: z.array(z.string()).default([]),
  noOvernightStays: z.array(z.string()).default([]),
  visits: z
    .array(
      z
        .object({ from: z.string(), to: z.string() })
        .refine(({ from, to }) => from < to),
    )
    .default([]),
  pricing: pricingSchema,
  comments: z.string().optional(),
})

export type ApplicationAnswers = z.TypeOf<typeof dataSchema>
