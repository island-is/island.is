import { gql } from '@apollo/client'
import { LanguageFields } from './languageFields'
import { FieldSettingsFragment } from './fieldSettings'
import { ListItemFragment } from './listItem'
import { RegistrationSlotFragment } from './registrationSlot'
import { ValueDtoFragment } from './value'

export const FieldFragment = gql`
  fragment Field on FormSystemField {
    id
    identifier
    screenId
    name {
      ...LanguageFields
    }
    informationText {
      ...LanguageFields
    }
    tooltip {
      ...LanguageFields
    }
    isPartOfMultiset
    fieldSettings {
      ...FieldSettings
    }
    fieldType
    list {
      ...ListItem
    }
    registrationSlots {
      ...RegistrationSlot
    }
    values {
      ...ValueDto
    }
    isRequired
    isHidden
    displayOrder
  }
  ${ValueDtoFragment}
  ${ListItemFragment}
  ${RegistrationSlotFragment}
  ${LanguageFields}
  ${FieldSettingsFragment}
`
