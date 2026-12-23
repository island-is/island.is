import { gql } from '@apollo/client'

export const RegistrationSlotFragment = gql`
  fragment RegistrationSlot on FormSystemRegistrationSlot {
    id
    instanceId
    startDate
    endDate
    location
    maxParticipants
    maxParticipantsPerRegistration
    allowWaitingList
  }
`
