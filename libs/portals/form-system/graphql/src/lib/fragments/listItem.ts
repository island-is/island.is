import { gql } from '@apollo/client'
import { LanguageFields } from './languageFields'

export const ListItemFragment = gql`
  fragment ListItem on FormSystemListItem {
    id
    label {
      ...LanguageFields
    }
    tooltip {
      ...LanguageFields
    }
    subLabel {
      ...LanguageFields
    }
    value
    displayOrder
    isSelected
    isRequired
  }
  ${LanguageFields}
`
