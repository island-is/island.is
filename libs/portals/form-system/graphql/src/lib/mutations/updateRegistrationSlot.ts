import { gql } from '@apollo/client'

export const UPDATE_REGISTRATION_SLOT = gql`
  mutation UpdateFormSystemRegistrationSlot(
    $input: FormSystemUpdateRegistrationSlotInput!
  ) {
    updateFormSystemRegistrationSlot(input: $input)
  }
`
