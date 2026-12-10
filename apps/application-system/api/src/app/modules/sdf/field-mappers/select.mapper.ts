import { FieldMapper } from './types'
import { applyClearOnChange, applyRefetchMetadata } from './utils'

export const mapSelectField: FieldMapper = (component, raw, context) => {
  component.isMulti = raw.isMulti === true
  applyRefetchMetadata(component, raw)
  applyClearOnChange(component, raw, context)
}
