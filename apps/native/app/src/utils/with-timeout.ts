import { NetworkError, TimeoutError } from './errors'

/**
 * Waits for `promise` at most `ms`, then fails with a TimeoutError. The work
 * itself carries on; a request that can be stopped takes a signal instead.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new TimeoutError(`No answer in ${ms / 1000} s`)),
      ms,
    )
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

/**
 * fetch, failing with a TimeoutError when no answer comes in `timeoutMs`, and
 * a NetworkError when the request doesn't get through. The caller's own
 * `signal` still cancels it, as an AbortError.
 */
export async function fetchWithTimeout(
  url: string,
  { timeoutMs, signal, ...init }: RequestInit & { timeoutMs: number },
): Promise<Response> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  if (signal?.aborted) {
    controller.abort()
  } else {
    signal?.addEventListener('abort', abort)
  }
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } catch (error) {
    if (timedOut) {
      throw new TimeoutError(`No answer in ${timeoutMs / 1000} s: ${url}`)
    }
    if (signal?.aborted) {
      throw error
    }
    // An answer, even an error status, resolves: fetch rejects only when
    // none came, e.g. without a connection.
    throw new NetworkError(
      `Couldn't reach ${url} (${
        error instanceof Error ? error.message : String(error)
      })`,
      error,
    )
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}
