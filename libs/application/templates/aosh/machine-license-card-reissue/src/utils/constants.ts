import { DefaultEvents } from '@island.is/application/types'

export type Events = { type: DefaultEvents.SUBMIT }

export enum States {
  PREREQUISITES = 'prerequisites',
  DRAFT = 'draft',
  COMPLETED = 'completed',
}

export enum Roles {
  APPLICANT = 'applicant',
}

export enum ApiActions {
  getLicenses = 'getLicenses',
  submitApplication = 'submitApplication',
}

export enum AddressDeliveryType {
  CURRENT = 'CurrentAddress',
  OTHER = 'OtherAddress',
}
