import { gql } from '@apollo/client'
import { ScreenFragment } from '../fragments/screen'

export const NOTIFY_EXTERNAL_SERVICE = gql`
  mutation NotifyFormSystemExternalSystem(
    $input: FormSystemNotificationInput!
  ) {
    notifyFormSystemExternalSystem(input: $input) {
      operationSuccessful
      populationOptions {
        isSelected
        json {
          value
          label {
            is
            en
          }
          propertyNumber
          address
          postalCode
          municipality
          registrationNumber
          model
          color {
            is
            en
          }
        }
        displayMetadata {
          label {
            is
            en
          }
          subLabel {
            is
            en
          }
          tooltip {
            is
            en
          }
        }
      }
      screen {
        ...Screen
      }
      screenError {
        hasError
        title {
          is
          en
        }
        message {
          is
          en
        }
      }
    }
  }
  ${ScreenFragment}
`
