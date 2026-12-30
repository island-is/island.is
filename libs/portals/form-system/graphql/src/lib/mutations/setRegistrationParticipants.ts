import { gql } from '@apollo/client'
import { RegistrationStatusFragment } from '../fragments/registrationStatus'

export const SET_REGISTRATION_PARTICIPANTS = gql`
  mutation SetFormSystemRegistrationParticipants(
    $input: FormSystemSetRegistrationParticipantsInput!
  ) {
    setFormSystemRegistrationParticipants(input: $input) {
      ...RegistrationStatus
    }
  }
  ${RegistrationStatusFragment}
`
