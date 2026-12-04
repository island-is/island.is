import { registerEnumType } from '@nestjs/graphql'

export enum UosLicenseKind {
  REGISTRATION = 'REGISTRATION',
  LICENSE = 'LICENSE',
}

/**
 * UOS only exposes whether a license is in effect. Reasons such as expired or
 * revoked are not available until UOS adds a status code / valid-to date.
 */
export enum UosLicenseStatus {
  IN_EFFECT = 'IN_EFFECT',
  NOT_IN_EFFECT = 'NOT_IN_EFFECT',
}

registerEnumType(UosLicenseKind, { name: 'UosLicenseKind' })
registerEnumType(UosLicenseStatus, { name: 'UosLicenseStatus' })
