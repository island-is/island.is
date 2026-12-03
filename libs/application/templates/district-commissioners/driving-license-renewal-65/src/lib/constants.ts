import { DefaultEvents } from '@island.is/application/types'

export type Events =
  | { type: DefaultEvents.SUBMIT }
  | { type: DefaultEvents.PAYMENT }
  | { type: DefaultEvents.ABORT }

export enum States {
  PREREQUISITES = 'prerequisites',
  DRAFT = 'draft',
  PAYMENT = 'payment',
  DONE = 'done',
}

export enum Roles {
  APPLICANT = 'applicant',
}

// Sýslumenn charge codes, the same as the driving-license template's 65+
// renewal (CHARGE_ITEM_CODES there).
export const CHARGE_ITEM_CODES = {
  RENEWAL_65: 'AY113',
  DELIVERY_FEE: 'AY145',
} as const

export enum Pickup {
  POST = 'post',
  DISTRICT = 'district',
}

// `renewalType`: decides the application flow after the photo step.
export enum RenewalType {
  WITHOUT_HEALTH_CERTIFICATE = 'withoutHealthCertificate',
  WITH_HEALTH_CERTIFICATE = 'withHealthCertificate',
}

// `selectLicensePhoto` value for the RLS quality photo. A Þjóðskrá photo is
// stored by its biometricId instead (same values as the driving-license
// template).
export const RLS_QUALITY_PHOTO = 'qualityPhoto'

export const MINIMUM_AGE = 65

// From this age the applicant always renews with a health certificate: the
// renewal type screen is skipped.
export const HEALTH_CERTIFICATE_REQUIRED_AGE = 75

// TEMPORARY: the applicant's age while fake data is on (see
// forms/prerequisites/fakeDataSubSection.ts).
export const FAKE_AGE = 70

// These remark codes block a 65+ renewal, as in the main driving license
// template (libs/application/templates/driving-license). Unlike there, an
// extended category (aukin ökuréttindi) does not: it is only detected.
export const remarksCannotRenew65 = ['400', '450', '95']
export const extendedLicenseCategories = [
  'C1',
  'C1E',
  'C',
  'CE',
  'D1',
  'D1E',
  'D',
  'DE',
  'Bfar',
  'Far',
  'FAR',
]

// validToCode 8 marks a temporary (bráðabirgða) license.
export const TEMPORARY_LICENSE_VALID_TO_CODE = 8
