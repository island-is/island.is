import { isNotFoundError } from './config'

describe('isNotFoundError', () => {
  it('recognizes errors for entries that do not exist', () => {
    expect(isNotFoundError({ name: 'NotFound', message: '' })).toBe(true)
    expect(
      isNotFoundError(
        new Error(JSON.stringify({ status: 404, statusText: 'Not Found' })),
      ),
    ).toBe(true)
  })

  it('does not treat other errors as a missing entry', () => {
    expect(isNotFoundError(new Error('Network Error'))).toBe(false)
    expect(isNotFoundError(new Error(JSON.stringify({ status: 403 })))).toBe(
      false,
    )
    expect(isNotFoundError(undefined)).toBe(false)
  })
})
