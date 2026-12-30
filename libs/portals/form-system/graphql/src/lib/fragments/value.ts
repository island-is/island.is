import { gql } from '@apollo/client'
import { LanguageFields } from './languageFields'

export const ValueFragment = gql`
  fragment Value on FormSystemValue {
    text
    number
    date
    nationalId
    name
    address
    postalCode
    municipality
    jobTitle
    altName
    homestayNumber
    propertyNumber
    totalDays
    totalAmount
    year
    isNullReport
    months {
      month
      amount
      days
    }
    value
    label {
      is
      en
    }
    email
    iskNumber
    checkboxValue
    phoneNumber
    bankAccount
    time
    maritalStatus
    status
    participantId
    registrationNumber
    model
    color {
      is
      en
    }
    s3Key
    isLoggedInUser
    paymentCode
  }
`

export const ValueDtoFragment = gql`
  fragment ValueDto on FormSystemValueDto {
    id
    order
    displayMetadata {
      isRequired
      label {
        ...LanguageFields
      }
      subLabel {
        ...LanguageFields
      }
      tooltip {
        ...LanguageFields
      }
    }
    json {
      ...Value
    }
  }
  ${ValueFragment}
  ${LanguageFields}
`
