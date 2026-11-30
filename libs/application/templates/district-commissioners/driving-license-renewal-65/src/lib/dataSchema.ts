import { z } from 'zod'
import { NO, YES } from '@island.is/application/core'
import { parsePhoneNumberFromString } from 'libphonenumber-js'
import { Pickup, RenewalType } from './constants'
import { m } from './messages'

const isValidPhoneNumber = (phoneNumber: string) => {
  const phone = parsePhoneNumberFromString(phoneNumber, 'IS')
  return !!phone && phone.isValid()
}

export const dataSchema = z.object({
  // TEMPORARY: see forms/prerequisites/fakeDataSubSection.ts.
  fakeData: z
    .object({
      useFakeData: z.enum([YES, NO]),
      currentLicense: z.string().optional(),
      hasThjodskraPhoto: z.enum([YES, NO]).optional(),
      hasRLSPhoto: z.enum([YES, NO]).optional(),
      age: z.string().optional(),
    })
    .optional(),
  approveExternalData: z.boolean().refine((v) => v),
  email: z.string().email(),
  phone: z.string().refine((v) => isValidPhoneNumber(v)),
  // A Þjóðskrá photo's biometricId, or RLS_QUALITY_PHOTO.
  selectLicensePhoto: z.string().min(1),
  // Decides the branch after the photo step: without a certificate the
  // applicant answers `healthDeclaration` (and uploads `healthCertificate` if
  // the declaration asks for it), with one they upload `healthCertificate`.
  // Only the screens shown send their keys; a key from a branch not taken may
  // hold stale answers, so read them through lib/health.ts.
  renewalType: z
    .string()
    .refine((value) => Object.values<string>(RenewalType).includes(value), {
      params: m.renewalTypeRequired,
    }),
  // Same questions as the driving-license template's healthDeclaration. The
  // screen sends every question, so an unanswered one fails here.
  healthDeclaration: z
    .object({
      usesContactGlasses: z.enum([YES, NO]),
      hasReducedPeripheralVision: z.enum([YES, NO]),
      hasEpilepsy: z.enum([YES, NO]),
      hasHeartDisease: z.enum([YES, NO]),
      hasMentalIllness: z.enum([YES, NO]),
      usesMedicalDrugs: z.enum([YES, NO]),
      isAlcoholic: z.enum([YES, NO]),
      hasDiabetes: z.enum([YES, NO]),
      isDisabled: z.enum([YES, NO]),
      hasOtherDiseases: z.enum([YES, NO]),
      // Set by the HealthDeclaration field when a vision answer contradicts
      // the current license.
      contactGlassesMismatch: z.boolean().optional(),
    })
    .optional(),
  healthCertificate: z
    .array(z.object({ name: z.string(), key: z.string() }))
    .refine((files) => files.length > 0, {
      params: m.healthCertificateRequired,
    })
    .optional(),
  delivery: z
    .object({
      deliveryMethod: z.enum([Pickup.POST, Pickup.DISTRICT]),
      jurisdiction: z.string().nullish(),
    })
    // Refined on the object itself (not the schema root), so the root keeps
    // working with `.partial()`; see libs/application/AGENTS.md.
    .refine(
      ({ deliveryMethod, jurisdiction }) =>
        deliveryMethod === Pickup.DISTRICT ? !!jurisdiction : true,
      { path: ['jurisdiction'], params: m.jurisdictionRequired },
    ),
})

export type DrivingLicenseRenewal65Answers = z.TypeOf<typeof dataSchema>
