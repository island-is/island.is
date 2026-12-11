import { DefaultEvents } from '@island.is/application/types'

export const MEDICAL_CERTIFICATE_REQUIRED_PRUNE_DAYS = 90
export const MEDICAL_CERTIFICATE_REMINDER_DAYS_BEFORE_PRUNE = 7

export enum MachineLicenseRenewalEvents {
  REQUEST_MEDICAL_CERTIFICATE = 'REQUEST_MEDICAL_CERTIFICATE',
}

export type Events = {
  type:
    | DefaultEvents.SUBMIT
    | DefaultEvents.ABORT
    | DefaultEvents.APPROVE
    | DefaultEvents.REJECT
    | MachineLicenseRenewalEvents.REQUEST_MEDICAL_CERTIFICATE
}

export enum States {
  PREREQUISITES = 'prerequisites',
  DRAFT = 'draft',
  PAYMENT = 'payment',
  SUBMITTED = 'submitted',
  APPROVED = 'approved',
  MEDICAL_CERTIFICATE_REQUIRED = 'medicalCertificateRequired',
  REJECTED = 'rejected',
}

export enum Roles {
  APPLICANT = 'applicant',
  ORGANIZATION = 'organization',
}

export enum ApiActions {
  getWorkMachineLicense = 'getWorkMachineLicense',
  submitApplication = 'submitApplication',
  verifyPaymentReceived = 'verifyPaymentReceived',
  sendApprovedNotification = 'sendApprovedNotification',
  sendMedicalCertificateRequiredNotification = 'sendMedicalCertificateRequiredNotification',
  submitNewMedicalCertificate = 'submitNewMedicalCertificate',
  sendRejectedNotification = 'sendRejectedNotification',
}

export enum DeliveryMethod {
  LEGAL_DOMICILE = 'legalDomicile',
  OTHER_ADDRESS = 'otherAddress',
}
