import { Operation } from '@apollo/client'
import { getMainDefinition } from '@apollo/client/utilities'

const MUTATIONS_SAFE_TO_REPEAT = new Set([
  'UpdateApplication',
  'CreateUploadUrl',
])

export const shouldRetry = (error: unknown, operation: Operation) => {
  if (!error) {
    return false
  }

  const definition = getMainDefinition(operation.query)
  if (
    definition.kind === 'OperationDefinition' &&
    definition.operation === 'mutation'
  ) {
    return MUTATIONS_SAFE_TO_REPEAT.has(operation.operationName)
  }

  return true
}
