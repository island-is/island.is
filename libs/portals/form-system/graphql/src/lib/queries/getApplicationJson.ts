import { gql } from '@apollo/client'
import { ValueFragment } from '../fragments/value'

export const GET_APPLICATION_JSON_SAMPLE = gql`
  query FormSystemApplicationJsonSample($input: FormSystemGetFormInput!) {
    formSystemApplicationJsonSample(input: $input) {
      jsonSample {
        id
        organizationNationalId
        slug
        formName {
          is
          en
        }
        isTest
        status
        submittedAt
        fields {
          identifier
          screenIdentifier
          screenTitle {
            is
            en
          }
          fieldTitle {
            is
            en
          }
          fieldType
          fieldSettings {
            isDecimal
            applicantType
            assetType
            familyType
          }
          values {
            order
            displayMetadata {
              label {
                is
                en
              }
              tooltip {
                is
                en
              }
              subLabel {
                is
                en
              }
            }
            json {
              ...Value
            }
          }
        }
      }
    }
  }
  ${ValueFragment}
`
