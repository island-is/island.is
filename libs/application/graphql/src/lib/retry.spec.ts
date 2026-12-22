import { gql, Operation } from '@apollo/client'
import { shouldRetry } from './retry'

const operation = (source: string, operationName: string) =>
  ({ query: gql(source), operationName } as Operation)

const networkError = new Error('Response not successful: 504')

describe('shouldRetry', () => {
  it('retries a query', () => {
    const query = operation(
      'query ApplicationApplication { a }',
      'ApplicationApplication',
    )
    expect(shouldRetry(networkError, query)).toBe(true)
  })

  it('retries a mutation that is safe to repeat', () => {
    const save = operation(
      'mutation UpdateApplication { a }',
      'UpdateApplication',
    )
    expect(shouldRetry(networkError, save)).toBe(true)
  })

  it('does not retry a submit', () => {
    const submit = operation(
      'mutation SubmitApplication { a }',
      'SubmitApplication',
    )
    expect(shouldRetry(networkError, submit)).toBe(false)
  })

  it('does not retry a mutation that is not on the list', () => {
    const templateMutation = operation(
      'mutation OJOIAUpdateDraftRegulation { a }',
      'OJOIAUpdateDraftRegulation',
    )
    expect(shouldRetry(networkError, templateMutation)).toBe(false)
  })

  it('does not retry without an error', () => {
    const query = operation(
      'query ApplicationApplication { a }',
      'ApplicationApplication',
    )
    expect(shouldRetry(undefined, query)).toBe(false)
  })
})
