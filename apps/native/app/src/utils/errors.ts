// The app's own errors for requests and waits. They're told apart by name,
// not instanceof: fetch rejects with its own AbortError, which is a
// cancellation too.

/** No answer came, e.g. without a connection. */
export class NetworkError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message)
    this.name = 'NetworkError'
    this.cause = cause
  }
}

/** No answer in time. */
export class TimeoutError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TimeoutError'
  }
}

/** Whoever was waiting stopped. */
export class AbortError extends Error {
  constructor() {
    super('Aborted')
    this.name = 'AbortError'
  }
}

/**
 * No answer: none came, or none in time. No connection, or one where nothing
 * gets through, e.g. a wifi without internet.
 */
export const isNetworkError = (error: unknown) =>
  error instanceof Error &&
  (error.name === 'NetworkError' || error.name === 'TimeoutError')

/** Cancelled, with our AbortError or fetch's own. */
export const isCancelled = (error: unknown) =>
  error instanceof Error && error.name === 'AbortError'
