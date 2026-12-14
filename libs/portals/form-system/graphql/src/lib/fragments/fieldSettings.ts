import { gql } from '@apollo/client'
import { LanguageFields } from './languageFields'
import { ListItemFragment } from './listItem'

export const FieldSettingsFragment = gql`
  fragment FieldSettings on FormSystemFieldSettings {
    shouldPopulate
    isReadonly
    inputFieldIds
    minValue
    maxValue
    isDecimal
    minLength
    maxLength
    minDate
    maxDate
    minDateDaysFromToday
    maxDateDaysFromToday
    minAmount
    maxAmount
    fieldsToSum
    year
    hasLink
    url
    buttonText {
      ...LanguageFields
    }
    hasPropertyInput
    hasPropertyList
    list {
      ...ListItem
    }
    listType
    fileTypes
    fileMaxSize
    maxFiles
    timeInterval
    isLarge
    isSingleColumn
    isCheckboxGroup
    requireAllCheckboxes
    zendeskIsCustomField
    zendeskCustomFieldId
    applicantType
    assetType
    familyType
    subLabel {
      ...LanguageFields
    }
    isAddressRequired
    isPhoneRequired
    isEmailRequired
    fetchEmailFromMyPages
    fetchBankAccountFromMyPages
    chargeItemCode
    chargeItemName
    chargeType
    performingOrgID
    priceAmount
    isDropdown
    paymentQuantityId
    showAddress
    zendeskTicketFieldId
    zendeskCustomObjectKey
    dataSourceUrl
  }
  ${ListItemFragment}
  ${LanguageFields}
`
