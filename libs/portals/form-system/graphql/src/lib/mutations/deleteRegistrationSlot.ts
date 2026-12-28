import { gql } from '@apollo/client'

export const DELETE_REGISTRATION_SLOT = gql`
  mutation DeleteFormSystemRegistrationSlot(
    $input: FormSystemDeleteRegistrationSlotInput!
  ) {
    deleteFormSystemRegistrationSlot(input: $input)
  }
`
