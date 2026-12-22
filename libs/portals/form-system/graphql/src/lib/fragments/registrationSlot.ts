import { gql } from '@apollo/client'

export const RegistrationSlotFragment = gql`
  fragment RegistrationSlot on FormSystemRegistrationSlot {
    id
    instanceId
    time
    location
    maxParticipants
    allowWaitingList
  }
`
