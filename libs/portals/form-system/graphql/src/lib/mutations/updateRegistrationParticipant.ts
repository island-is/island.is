import { gql } from '@apollo/client'
import { RegistrationParticipantFragment } from '../fragments/registrationStatus'

export const UPDATE_REGISTRATION_PARTICIPANT = gql`
  mutation UpdateFormSystemRegistrationParticipant(
    $input: FormSystemUpdateRegistrationParticipantInput!
  ) {
    updateFormSystemRegistrationParticipant(input: $input) {
      ...RegistrationParticipant
    }
  }
  ${RegistrationParticipantFragment}
`
