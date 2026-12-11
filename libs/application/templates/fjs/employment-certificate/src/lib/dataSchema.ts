import { z } from 'zod'
import { COMMENT_MAX_LENGTH, YES } from '../utils/constants'
import { employmentHistory } from './messages'

export const dataSchema = z.object({
  approveExternalData: z.boolean().refine((v) => v),
  applicant: z.object({
    name: z.string(),
    nationalId: z.string(),
    // Read-only from the user's profile, which has already verified it, and
    // may have none. Not checked again: the applicant couldn't correct it.
    email: z.string().optional(),
  }),
  previewVersion: z.string().min(1),
  institutionIds: z.array(z.string()).refine((ids) => ids.length > 0, {
    params: employmentHistory.noneSelectedError,
  }),
  includeUnion: z.array(z.enum([YES])).optional(),
  comment: z
    .string()
    .optional()
    .refine((value) => (value ?? '').trim().length <= COMMENT_MAX_LENGTH, {
      params: {
        ...employmentHistory.commentTooLong,
        values: { max: COMMENT_MAX_LENGTH },
      },
    }),
})

export type ApplicationAnswers = z.TypeOf<typeof dataSchema>
