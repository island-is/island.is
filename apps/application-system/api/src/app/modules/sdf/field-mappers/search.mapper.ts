import { FieldMapper } from './types'
import { applyClearOnChange, applyRefetchMetadata } from './utils'

export const mapSearchField: FieldMapper = (component, raw, context) => {
  applyRefetchMetadata(component, raw)
  applyClearOnChange(component, raw, context)
  component.searchAction = String(raw.searchAction ?? '')
  component.minQueryLength =
    typeof raw.minQueryLength === 'number' ? raw.minQueryLength : undefined
}
