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

// Actions in this template's module in template-api-modules.
export enum ApiActions {
  submitApplication = 'submitApplication',
}

export enum Roles {
  APPLICANT = 'applicant',
}

// Same charge codes as the driving-license template's 65+ renewal.
export const CHARGE_ITEM_CODES = {
  RENEWAL_65: 'AY113',
  DELIVERY_FEE: 'AY145',
} as const

export enum Pickup {
  POST = 'post',
  DISTRICT = 'district',
}

export enum RenewalType {
  WITHOUT_HEALTH_CERTIFICATE = 'withoutHealthCertificate',
  WITH_HEALTH_CERTIFICATE = 'withHealthCertificate',
}

// `selectLicensePhoto` for the RLS photo; a Þjóðskrá photo uses its id.
export const RLS_QUALITY_PHOTO = 'qualityPhoto'

export const MINIMUM_AGE = 65

export const HEALTH_CERTIFICATE_REQUIRED_AGE = 75

// TEMPORARY: the age while fake data is on.
export const FAKE_AGE = 70

// Remarks that block a 65+ renewal, as in the driving-license template.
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
