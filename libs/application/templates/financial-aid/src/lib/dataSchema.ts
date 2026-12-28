import { error } from './messages/index'
import { z } from 'zod'
import {
  Employment,
  HomeCircumstances,
} from '@island.is/financial-aid/shared/lib'
import { isValidEmail, isValidNationalId, isValidPhone } from './utils'
import { ApproveOptions } from './types'
import {
  ADDITIONAL_DOCUMENTS_COMMENT_MAX_LENGTH,
  ADDITIONAL_DOCUMENTS_MESSAGE_MAX_LENGTH,
  REJECTION_MESSAGE_MAX_LENGTH,
} from './constants'

const relationshipStatusSchema = z
  .object({
    unregisteredCohabitation: z.nativeEnum(ApproveOptions).refine((v) => v, {
      params: error.validation.radioErrorMessage,
    }),
    spouseEmail: z.string().optional(),
    spouseNationalId: z.string().optional(),
    spouseApproveTerms: z.array(z.string()).optional(),
  })
  .refine(
    (v) =>
      v.unregisteredCohabitation === ApproveOptions.Yes
        ? v.spouseEmail &&
          isValidEmail(v.spouseEmail) &&
          v.spouseNationalId &&
          isValidNationalId(v.spouseNationalId) &&
          v.spouseApproveTerms &&
          v.spouseApproveTerms.length === 1
        : true,
    {
      //More detailed error messages are in the UnknownRelationshipForm component
      params: error.validation.email,
    },
  )

const childrenSchoolInfoSchema = z.array(
  z.object({
    fullName: z.string(),
    nationalId: z.string(),
    school: z.string(),
    livesWithApplicant: z.boolean(),
    livesWithBothParents: z.boolean(),
  }),
)

const homeCircumstancesSchema = z
  .object({
    type: z.nativeEnum(HomeCircumstances).refine((v) => v, {
      params: error.validation.radioErrorMessage,
    }),
    custom: z.string().optional(),
  })
  .refine((v) => (v.type === HomeCircumstances.OTHER ? v.custom : true), {
    params: error.validation.inputErrorMessage,
    path: ['custom'],
  })

const studentSchema = z
  .object({
    isStudent: z.nativeEnum(ApproveOptions).refine((v) => v, {
      params: error.validation.radioErrorMessage,
    }),
    custom: z.string().optional(),
  })
  .refine((v) => (v.isStudent === ApproveOptions.Yes ? v.custom : true), {
    params: error.validation.inputErrorMessage,
    path: ['custom'],
  })

const employmentSchema = z
  .object({
    type: z.nativeEnum(Employment).refine((v) => v, {
      params: error.validation.radioErrorMessage,
    }),
    custom: z.string().optional(),
  })
  .refine((v) => (v.type === Employment.OTHER ? v.custom : true), {
    params: error.validation.inputErrorMessage,
    path: ['custom'],
  })

const File = z.object({
  name: z.string(),
  key: z.string(),
  url: z.string().optional(),
})

// Written by Veita when it sends ADDITIONALDOCUMENTSREQUIRED. Answers
// deep-merge, so Veita must send every key on every request (en: '' when
// there is no English) or values from an earlier request survive. requestId is set by the template, not by Veita.
const additionalDocumentsRequestSchema = z.object({
  requestId: z.string().optional(),
  message: z.object({
    is: z.string().min(1).max(ADDITIONAL_DOCUMENTS_MESSAGE_MAX_LENGTH),
    en: z.string().max(ADDITIONAL_DOCUMENTS_MESSAGE_MAX_LENGTH),
  }),
})

// Written by Veita when it sends REJECT: the counsellor's reason for the
// rejection. Same format as the additional documents request, but English is
// optional. The rejected state is terminal, so a stale value cannot survive.
const rejectionSchema = z.object({
  message: z.object({
    is: z.string().min(1).max(REJECTION_MESSAGE_MAX_LENGTH),
    en: z.string().max(REJECTION_MESSAGE_MAX_LENGTH).optional(),
  }),
})

// Written by the applicant in the additional documents state. Reset by the
// template each time Veita sends a new request.
const additionalDocumentsSchema = z.object({
  files: z.array(File).refine((v) => v.length > 0, {
    params: error.validation.additionalDocumentsFiles,
  }),
  comment: z
    .string()
    .optional()
    .refine((v) => !v || v.length <= ADDITIONAL_DOCUMENTS_COMMENT_MAX_LENGTH, {
      params: error.validation.additionalDocumentsComment,
    }),
})

export const dataSchema = z.object({
  approveExternalData: z.boolean().refine((v) => v, {
    params: error.validation.dataGathering,
  }),
  approveExternalDataSpouse: z.boolean().refine((v) => v, {
    params: error.validation.dataGathering,
  }),
  spouse: z.object({
    email: z.string().refine((v) => isValidEmail(v), {
      params: error.validation.email,
    }),
    approveTerms: z.array(z.string()).refine((v) => v && v.length === 1, {
      params: error.validation.approveSpouse,
    }),
  }),
  relationshipStatus: relationshipStatusSchema,
  childrenSchoolInfo: childrenSchoolInfoSchema,
  childrenComment: z.string().optional(),
  rvkChildrenFiles: z.array(File).optional(),
  homeCircumstances: homeCircumstancesSchema,
  student: studentSchema,
  employment: employmentSchema,
  income: z.enum([ApproveOptions.Yes, ApproveOptions.No]).refine((v) => v, {
    params: error.validation.radioErrorMessage,
  }),
  bankInfo: z.object({
    bankNumber: z.string().optional(),
    ledger: z.string().optional(),
    accountNumber: z.string().optional(),
  }),
  personalTaxCredit: z
    .enum([ApproveOptions.Yes, ApproveOptions.No])
    .refine((v) => v, {
      params: error.validation.radioErrorMessage,
    }),
  formComment: z.string().optional(),
  contactInfo: z.object({
    email: z.string().refine((v) => isValidEmail(v), {
      params: error.validation.email,
    }),
    phone: z.string().refine((v) => isValidPhone(v), {
      params: error.validation.phone,
    }),
  }),
  spouseIncome: z
    .enum([ApproveOptions.Yes, ApproveOptions.No])
    .refine((v) => v, {
      params: error.validation.radioErrorMessage,
    }),
  spouseContactInfo: z.object({
    email: z.string().refine((v) => isValidEmail(v), {
      params: error.validation.email,
    }),
    phone: z.string().refine((v) => isValidPhone(v), {
      params: error.validation.phone,
    }),
  }),
  spouseFormComment: z.string().optional(),
  spouseName: z.string().optional(),
  additionalDocumentsRequest: additionalDocumentsRequestSchema,
  additionalDocuments: additionalDocumentsSchema,
  rejection: rejectionSchema,
})

export type answersSchema = z.infer<typeof dataSchema>
