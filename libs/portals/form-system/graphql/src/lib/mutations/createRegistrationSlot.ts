import { gql } from '@apollo/client'
import { RegistrationSlotFragment } from '../fragments/registrationSlot'

export const CREATE_REGISTRATION_SLOT = gql`
  mutation CreateFormSystemRegistrationSlot(
    $input: FormSystemCreateRegistrationSlotInput!
  ) {
    createFormSystemRegistrationSlot(input: $input) {
      ...RegistrationSlot
    }
  }
  ${RegistrationSlotFragment}
`
