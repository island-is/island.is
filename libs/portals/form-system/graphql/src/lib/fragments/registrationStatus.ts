import { gql } from '@apollo/client'

export const RegistrationParticipantFragment = gql`
  fragment RegistrationParticipant on FormSystemRegistrationParticipant {
    id
    instanceId
    nationalId
    name
    contactInfo {
      email
      phone
    }
    status
    position
    reservedAt
    onWaitingList
  }
`

export const RegistrationStatusFragment = gql`
  fragment RegistrationStatus on FormSystemRegistrationStatus {
    fieldId
    selectedSlotId
    reservationExpired
    slots {
      id
      instanceId
      startDate
      endDate
      location
      maxParticipants
      maxParticipantsPerRegistration
      allowWaitingList
      availableSeats
      maxSelectable
    }
    participants {
      ...RegistrationParticipant
    }
  }
  ${RegistrationParticipantFragment}
`
