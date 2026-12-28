export const RegistrationParticipantStatus = {
  RESERVED: 'RESERVED',
  REGISTERED: 'REGISTERED',
  WAITING_LIST: 'WAITING_LIST',
  CANCELLED: 'CANCELLED',
} as const

export type RegistrationParticipantStatus =
  (typeof RegistrationParticipantStatus)[keyof typeof RegistrationParticipantStatus]
