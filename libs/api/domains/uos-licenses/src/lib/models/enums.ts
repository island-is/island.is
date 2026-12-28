import { registerEnumType } from '@nestjs/graphql'

export enum UosLicenseKind {
  REGISTRATION = 'REGISTRATION',
  LICENSE = 'LICENSE',
}

/**
 * Derived from UOS `in_effect` and the valid-to date.
 * NOT_IN_EFFECT covers licenses UOS marks as not in effect without a past
 * valid-to date, e.g. revoked or replaced.
 */
export enum UosLicenseStatus {
  IN_EFFECT = 'IN_EFFECT',
  EXPIRING = 'EXPIRING',
  EXPIRED = 'EXPIRED',
  NOT_IN_EFFECT = 'NOT_IN_EFFECT',
}

registerEnumType(UosLicenseKind, { name: 'UosLicenseKind' })
registerEnumType(UosLicenseStatus, { name: 'UosLicenseStatus' })
