import { z } from 'zod'
import { NO, YES } from '@island.is/application/core'
import { isRunningOnEnvironment } from '@island.is/shared/utils'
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
      hasExtendedRights: z.enum([YES, NO]).optional(),
      advancedCategories: z.array(z.string()).optional(),
    })
    // Not accepted in production: the feature flag only hides the screen.
    .refine(() => !isRunningOnEnvironment('production'))
    .optional(),
  approveExternalData: z.boolean().refine((v) => v),
  email: z.string().email(),
  phone: z.string().refine((v) => isValidPhoneNumber(v)),
  // A Þjóðskrá photo's biometricId, or RLS_QUALITY_PHOTO.
  selectLicensePhoto: z.string().min(1),
  // A skipped branch may keep stale answers: read them through lib/health.ts.
  renewalType: z
    .string()
    .refine((value) => Object.values<string>(RenewalType).includes(value), {
      params: m.renewalTypeRequired,
    }),
  // The screen sends every question, so an unanswered one fails here.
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
    })
    .optional(),
  // Blocks Continue on a screen that shows the upload: the upload stores an
  // empty list as soon as it is shown.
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
    // Refined here, not at the root, so `.partial()` still works.
    .refine(
      ({ deliveryMethod, jurisdiction }) =>
        deliveryMethod === Pickup.DISTRICT ? !!jurisdiction : true,
      { path: ['jurisdiction'], params: m.jurisdictionRequired },
    ),
})
