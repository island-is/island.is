type ErrorMetadata = {
  httpStatus?: number
  traceId?: string
  /** The decoded upstream body (or the error itself), for logging only. */
  raw?: unknown
}

export type VmstErrorDetails = ErrorMetadata &
  (
    | { kind: 'field-validation'; errors: Record<string, string[]> }
    | { kind: 'rejection'; message: string }
    | {
        kind: 'unknown'
        reason: 'unrecognized-response' | 'unreadable-response'
      }
  )

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isHttpStatus = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 400 &&
  value <= 599

const isFieldErrors = (value: unknown): value is Record<string, string[]> =>
  isRecord(value) &&
  Object.keys(value).length > 0 &&
  Object.values(value).every(
    (messages) =>
      Array.isArray(messages) &&
      messages.length > 0 &&
      messages.every(
        (message) => typeof message === 'string' && message.trim() !== '',
      ),
  )

const toRaw = (value: unknown) =>
  value instanceof Error
    ? { name: value.name, message: value.message, stack: value.stack }
    : value

const isResponse = (
  value: unknown,
): value is { status: number; clone: () => { text: () => Promise<string> } } =>
  isRecord(value) &&
  isHttpStatus(value.status) &&
  typeof value.clone === 'function' &&
  typeof value.text === 'function'

/** Reads native and polyfilled Responses, wrapped client errors and decoded bodies. */
export const readVmstError = async (
  error: unknown,
): Promise<VmstErrorDetails> => {
  let body: unknown = error
  let httpStatus: number | undefined

  if (isResponse(error)) {
    httpStatus = error.status
    let text: string | undefined
    try {
      text = await error.clone().text()
      body = JSON.parse(text)
    } catch {
      return {
        kind: 'unknown',
        httpStatus,
        reason: 'unreadable-response',
        raw: text,
      }
    }
  } else if (isRecord(error) && 'body' in error) {
    httpStatus = isHttpStatus(error.status) ? error.status : undefined
    body = error.body
  } else if (isRecord(error) && isHttpStatus(error.status)) {
    httpStatus = error.status
  }

  const metadata: ErrorMetadata = { httpStatus, raw: toRaw(body) }
  if (!isRecord(body)) {
    return { ...metadata, kind: 'unknown', reason: 'unrecognized-response' }
  }

  if (
    typeof body.traceId === 'string' &&
    /^[a-zA-Z0-9|:._-]{1,200}$/.test(body.traceId)
  ) {
    metadata.traceId = body.traceId
  }

  if (
    (httpStatus === 400 || httpStatus === 422) &&
    body.status === httpStatus &&
    isFieldErrors(body.errors)
  ) {
    return { ...metadata, kind: 'field-validation', errors: body.errors }
  }

  if (
    (httpStatus === undefined || [400, 422, 500].includes(httpStatus)) &&
    typeof body.status === 'string' &&
    body.status.trim() !== '' &&
    body.id === null
  ) {
    return { ...metadata, kind: 'rejection', message: body.status }
  }

  return { ...metadata, kind: 'unknown', reason: 'unrecognized-response' }
}
