import {
  coreErrorMessages,
  EMAIL_REGEX,
  NO,
  YES,
} from '@island.is/application/core'
import { parsePhoneNumberFromString } from 'libphonenumber-js'
import { z } from 'zod'
import * as kennitala from 'kennitala'
import * as m from './messages'
import { EXEMPTION_REASONS, LegalDomicileOption } from '../utils/constants'

const isValidPhoneNumber = (phoneNumber: string) => {
  const phone = parsePhoneNumberFromString(phoneNumber, 'IS')
  return !!phone && phone.isValid()
}

const isValidEmail = (value: string) => EMAIL_REGEX.test(value)

const confirmReadSchema = z.object({
  privacyPolicy: z.array(z.literal(YES)).length(1),
  housingBenefitsInfo: z.array(z.literal(YES)).length(1),
})

const fileSchema = z.object({ key: z.string(), name: z.string() })

const exemptionReasons = EXEMPTION_REASONS

const bankAccountSchema = z.object({
  bankNumber: z.string().optional(),
  ledger: z.string().optional(),
  accountNumber: z.string().optional(),
})

const nationalIdWithNameSchema = z.object({
  nationalId: z.string().optional(),
  name: z.string().optional(),
})

const applicantSchema = z.object({
  name: z.string().min(1),
  nationalId: z
    .string()
    .refine((nationalId) => nationalId && kennitala.isValid(nationalId)),
  address: z.string().min(1),
  postalCode: z.string().optional(),
  city: z.string().min(1),
  postalCodeAndCity: z.string().optional(),
  email: z.string().refine((v) => isValidEmail(v)),
  phoneNumber: z
    .string()
    .optional()
    .refine((v) => !v || isValidPhoneNumber(v)),
  bankAccount: bankAccountSchema.optional(),
})

const householdMemberRowSchema = z
  .object({
    nationalIdWithName: nationalIdWithNameSchema.optional(),
    file: z.array(fileSchema).optional(),
  })
  .passthrough() // TableRepeater adds isRemoved, isUnsaved, etc.

const devMockTaxVariants = [
  'withSampleData',
  'emptySuccess',
  'filedWithinFiveYears',
] as const

const baseSchema = z
  .object({
    mockData: z.array(z.string()).optional(),
    devMockSettings: z
      .object({
        useMock: z.union([z.literal(YES), z.literal('no')]).optional(),
        mockRentalAgreements: z.array(z.literal(YES)).optional(),
        mockTaxReturn: z.array(z.literal(YES)).optional(),
        mockTaxReturnVariant: z.enum(devMockTaxVariants).optional(),
      })
      .optional(),
    assigneeDevMockSettings: z
      .object({
        useMock: z.union([z.literal(YES), z.literal('no')]).optional(),
        mockTaxReturn: z.array(z.literal(YES)).optional(),
        mockTaxReturnVariant: z.enum(devMockTaxVariants).optional(),
        mockNationalRegistryAddress: z.array(z.literal(YES)).optional(),
      })
      .optional(),
    confirmRead: confirmReadSchema.optional(),
    approveExternalData: z.literal(true).optional(),
    applicant: applicantSchema.optional(),
    rentalAgreement: z
      .object({
        answer: z.string().min(1),
      })
      .optional(),
    legalDomicileOption: z
      .union([z.nativeEnum(LegalDomicileOption), z.literal('')])
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    exemptionReason: z
      .union([z.enum(exemptionReasons), z.literal('')])
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    householdMembersTableRepeater: z
      .array(householdMemberRowSchema)
      .optional()
      .nullable(),
    signedAssignees: z.array(z.string()).optional(),
    rejectedAssignees: z.array(z.string()).optional(),
    /** National IDs of assignees who finished the assignee-prerequisite step (same state). */
    assigneePrerequisitesCompleted: z.array(z.string()).optional(),
    assigneePrereq: z
      .object({
        confirmRead: z.array(z.string()).optional(),
      })
      .optional(),
    assigneePrereqByNationalId: z
      .record(
        z.string(),
        z
          .object({
            confirmRead: z.array(z.string()).optional(),
          })
          .optional(),
      )
      .optional(),
    assigneeApproval: z
      .object({
        confirmRead: z.array(z.string()).optional(),
      })
      .optional(),
    incomeHasOtherIncome: z.union([z.literal(YES), z.literal(NO)]).optional(),
    incomeContractorCheckbox: z
      .union([z.array(z.literal(YES)), z.literal('')])
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    incomeForeignCheckbox: z
      .union([z.array(z.literal(YES)), z.literal('')])
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    incomeOtherCheckbox: z
      .union([z.array(z.literal(YES)), z.literal('')])
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    incomeContractorDescription: z.string().optional(),
    incomeForeignDescription: z.string().optional(),
    incomeOtherDescription: z.string().optional(),
    incomeNoTaxReturnDescription: z.string().optional(),
    assetsDeclarationTextField: z.string().optional(),
    payment: z
      .object({
        paymentRadio: z.enum(['me', 'landlord']).optional(),
        landlordSelection: z.string().nullish(),
        // clearOnChange sets these to "" when switching to "me"; must accept string
        landlordBankAccount: z
          .union([bankAccountSchema, z.string(), z.null()])
          .optional(),
      })
      .superRefine((payment, ctx) => {
        if (payment.paymentRadio !== 'landlord') return

        const landlordBankAccount = payment.landlordBankAccount as
          | { bankNumber?: string; ledger?: string; accountNumber?: string }
          | undefined
        const bankNumber = landlordBankAccount?.bankNumber?.trim() ?? ''
        const ledger = landlordBankAccount?.ledger?.trim() ?? ''
        const accountNumber = landlordBankAccount?.accountNumber?.trim() ?? ''
        if (!bankNumber || !ledger || !accountNumber) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['landlordBankAccount'],
            params:
              m.draftMessages.paymentSection
                .validationLandlordBankAccountRequired,
          })
        }
      })
      .optional(),
    // Preserve per-user buckets (`{nationalId}.*`) used by applicant/assignee forms.
  })
  .passthrough()

export const dataSchema = baseSchema
  .superRefine((data, ctx) => {
    if (!data.applicant) return
    const acc = data.applicant.bankAccount
    const bankNumber = acc?.bankNumber?.trim() ?? ''
    const ledger = acc?.ledger?.trim() ?? ''
    const accountNumber = acc?.accountNumber?.trim() ?? ''
    const anyPart = !!(bankNumber || ledger || accountNumber)
    const complete = !!(bankNumber && ledger && accountNumber)
    if (!complete) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['applicant', 'bankAccount'],
        params: anyPart
          ? m.draftMessages.personalInformation.validationBankAccountIncomplete
          : m.draftMessages.personalInformation.validationBankAccountRequired,
      })
    }
  })
  .superRefine((data, ctx) => {
    const settings = data.devMockSettings
    const taxMockOn =
      settings?.useMock === YES &&
      Array.isArray(settings.mockTaxReturn) &&
      settings.mockTaxReturn.includes(YES)
    if (taxMockOn && !settings?.mockTaxReturnVariant) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['devMockSettings', 'mockTaxReturnVariant'],
        params: m.prereqMessages.devMockTaxVariantRequired,
      })
    }
  })
  .superRefine((data, ctx) => {
    const settings = data.assigneeDevMockSettings
    const taxMockOn =
      settings?.useMock === YES &&
      Array.isArray(settings.mockTaxReturn) &&
      settings.mockTaxReturn.includes(YES)
    if (taxMockOn && !settings?.mockTaxReturnVariant) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['assigneeDevMockSettings', 'mockTaxReturnVariant'],
        params: m.prereqMessages.devMockTaxVariantRequired,
      })
    }
  })
  .superRefine((data, ctx) => {
    // Only validate the exemption reason when the applicant chose to apply for an exemption.
    // Skip when the legal domicile section was never shown (address matches) or the
    // applicant chose to refetch from the national registry instead.
    if (data.legalDomicileOption !== LegalDomicileOption.EXEMPTION) return

    if (
      !data.exemptionReason ||
      !exemptionReasons.includes(data.exemptionReason)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['exemptionReason'],
        params: m.draftMessages.exemptionSection.validationReasonRequired,
      })
    }
  })
  .superRefine((data, ctx) => {
    // Household members answer under their own kennitala bucket. When a member chose to
    // apply for a legal domicile exemption, they must also pick a reason.
    //
    // Removing a household member only marks their repeater row isRemoved; their bucket
    // stays. Their form is no longer shown, so nobody can supply a missing reason: skip
    // buckets that belong only to removed rows. A kennitala that an active row also uses
    // (re-added after removal) is still validated.
    const rows = Array.isArray(data.householdMembersTableRepeater)
      ? data.householdMembersTableRepeater
      : []
    const toKey = (nationalId?: string) => {
      const trimmed = nationalId?.trim()
      return trimmed && kennitala.isValid(trimmed)
        ? kennitala.sanitize(trimmed)
        : undefined
    }
    const activeIds = new Set<string>()
    const removedIds = new Set<string>()
    for (const row of rows) {
      const id = toKey(row.nationalIdWithName?.nationalId)
      if (!id) continue
      if ((row as { isRemoved?: boolean }).isRemoved) removedIds.add(id)
      else activeIds.add(id)
    }

    for (const [key, bucket] of Object.entries(
      data as Record<string, unknown>,
    )) {
      if (!kennitala.isValid(key)) continue
      if (removedIds.has(key) && !activeIds.has(key)) continue
      if (!bucket || typeof bucket !== 'object') continue
      const wrongHome = (bucket as { wrongHome?: unknown }).wrongHome
      if (!wrongHome || typeof wrongHome !== 'object') continue
      const { legalDomicileOption, exemptionReason } = wrongHome as {
        legalDomicileOption?: unknown
        exemptionReason?: unknown
      }
      if (legalDomicileOption !== LegalDomicileOption.EXEMPTION) continue
      if (
        typeof exemptionReason === 'string' &&
        (exemptionReasons as readonly string[]).includes(exemptionReason)
      ) {
        continue
      }
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [key, 'wrongHome', 'exemptionReason'],
        params: m.draftMessages.exemptionSection.validationReasonRequired,
      })
    }
  })
  .superRefine((data, ctx) => {
    // Household members validation - when rental agreement is selected and user has added rows,
    // validate each row has valid nationalId. Contract tenants from the rental agreement
    // are displayed via getStaticTableData and are NOT in householdMembersTableRepeater,
    // so it is valid for this to be empty when only contract tenants exist.
    // Skip isRemoved rows (TableRepeater marks these before submit cleanup).
    const rows = data.rentalAgreement?.answer
      ? Array.isArray(data.householdMembersTableRepeater)
        ? data.householdMembersTableRepeater
        : []
      : []
    rows.forEach((row, index) => {
      if ((row as { isRemoved?: boolean }).isRemoved) return
      const natId = row.nationalIdWithName?.nationalId?.trim()
      if (!natId || !kennitala.isValid(natId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [
            'householdMembersTableRepeater',
            index,
            'nationalIdWithName',
            'nationalId',
          ],
          params:
            m.draftMessages.householdMembersSection
              .validationNationalIdRequired,
        })
      }
    })
  })
  .superRefine((data, ctx) => {
    const applicantNatRaw = data.applicant?.nationalId?.trim()
    if (!applicantNatRaw || !kennitala.isValid(applicantNatRaw)) return

    const kt = kennitala.sanitize(applicantNatRaw)
    const bucket = (data as Record<string, unknown>)[kt]
    if (!bucket || typeof bucket !== 'object') return

    const repeater = (
      bucket as {
        applicantSubmitAccessAgreementRepeater?: unknown
      }
    ).applicantSubmitAccessAgreementRepeater
    if (!Array.isArray(repeater) || repeater.length === 0) return

    repeater.forEach((row, index) => {
      const file = (row as { file?: unknown }).file
      const hasFiles =
        Array.isArray(file) &&
        file.length > 0 &&
        file.every(
          (f) =>
            typeof f === 'object' &&
            f !== null &&
            typeof (f as { key?: string }).key === 'string' &&
            typeof (f as { name?: string }).name === 'string',
        )
      if (hasFiles) return

      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [kt, 'applicantSubmitAccessAgreementRepeater', index, 'file'],
        params: m.draftMessages.exemptionSection.validationFileRequired,
      })
    })
  })
  .superRefine((data, ctx) => {
    const repeater = (data as { mainFormAccessAgreementRepeater?: unknown })
      .mainFormAccessAgreementRepeater
    if (!Array.isArray(repeater)) return

    repeater.forEach((row, index) => {
      const file = (row as { file?: unknown }).file
      const hasFiles =
        Array.isArray(file) &&
        file.length > 0 &&
        file.every(
          (f) =>
            typeof f === 'object' &&
            f !== null &&
            typeof (f as { key?: string }).key === 'string' &&
            typeof (f as { name?: string }).name === 'string',
        )
      if (!hasFiles) return

      const cid = (row as { childNationalId?: string }).childNationalId?.trim()
      if (!cid || !kennitala.isValid(cid)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['mainFormAccessAgreementRepeater', index, 'childNationalId'],
          params:
            m.draftMessages.accessAgreementSection
              .validationChildNationalIdWhenFileUploaded,
        })
      }
    })
  })
  .superRefine((data, ctx) => {
    if (data.incomeHasOtherIncome !== YES) return

    const parseIncomeAmount = (value?: string) => {
      const numeric = value?.replace(/[^\d]/g, '') ?? ''
      return numeric ? Number(numeric) : undefined
    }

    const categories = [
      {
        checked: !!data.incomeContractorCheckbox?.includes(YES),
        amount: parseIncomeAmount(data.incomeContractorDescription),
        descPath: ['incomeContractorDescription'] as const,
      },
      {
        checked: !!data.incomeForeignCheckbox?.includes(YES),
        amount: parseIncomeAmount(data.incomeForeignDescription),
        descPath: ['incomeForeignDescription'] as const,
      },
      {
        checked: !!data.incomeOtherCheckbox?.includes(YES),
        amount: parseIncomeAmount(data.incomeOtherDescription),
        descPath: ['incomeOtherDescription'] as const,
      },
    ]

    for (const c of categories) {
      if (!c.checked) continue
      if (!c.amount || c.amount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [...c.descPath],
          params:
            m.draftMessages.incomeSection.validationCategoryAmountRequired,
        })
      }
    }
  })
  .superRefine((data, ctx) => {
    if (data.incomeNoTaxReturnDescription === undefined) return

    if (!data.incomeNoTaxReturnDescription.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['incomeNoTaxReturnDescription'],
        params:
          m.draftMessages.incomeNoTaxReturnSection
            .validationDescriptionRequired,
      })
    }
  })
  .superRefine((data, ctx) => {
    if (data.assetsDeclarationTextField === undefined) return

    if (!data.assetsDeclarationTextField.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['assetsDeclarationTextField'],
        params:
          m.draftMessages.assetsDeclarationSection.validationTextFieldRequired,
      })
    }
  })
  .superRefine((data, ctx) => {
    for (const [key, value] of Object.entries(data)) {
      if (!kennitala.isValid(key) || typeof value !== 'object' || !value) {
        continue
      }

      const bucket = value as Record<string, unknown>
      if (!('approveExternalData' in bucket)) continue
      if (bucket.approveExternalData !== true) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key, 'approveExternalData'],
          params: coreErrorMessages.defaultError,
        })
      }
      if (!bucket.assigneeInfo || typeof bucket.assigneeInfo !== 'object') {
        continue
      }

      if (bucket.assetDeclerationTextField === undefined) {
        continue
      }

      const text =
        typeof bucket.assetDeclerationTextField === 'string'
          ? bucket.assetDeclerationTextField.trim()
          : ''

      if (!text) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key, 'assetDeclerationTextField'],
          params: m.assigneeDraft.validationAssetDeclerationTextFieldRequired,
        })
      }

      if (bucket.incomeDeclarationTextField !== undefined) {
        const incomeText =
          typeof bucket.incomeDeclarationTextField === 'string'
            ? bucket.incomeDeclarationTextField.trim()
            : ''

        if (!incomeText) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key, 'incomeDeclarationTextField'],
            params:
              m.assigneeDraft.validationIncomeDeclarationTextFieldRequired,
          })
        }
      }
    }
  })

export type ApplicationAnswers = z.TypeOf<typeof baseSchema>
