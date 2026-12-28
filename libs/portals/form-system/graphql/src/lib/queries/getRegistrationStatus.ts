import { gql } from '@apollo/client'
import { RegistrationStatusFragment } from '../fragments/registrationStatus'

export const GET_REGISTRATION_STATUS = gql`
  query FormSystemRegistrationStatus(
    $input: FormSystemGetRegistrationStatusInput!
  ) {
    formSystemRegistrationStatus(input: $input) {
      ...RegistrationStatus
    }
  }
  ${RegistrationStatusFragment}
`
