import { ApolloError } from '@apollo/client'
import { TRANSLATION_WRITES_DISABLED_ERROR } from '@island.is/application/utils'
import type { FormatMessage } from '@island.is/localization'
import {
  findProblemInApolloError,
  ProblemType,
} from '@island.is/shared/problem'
import { m } from '../lib/messages'

/** Toasts should not show multi-line stack traces or huge Sequelize messages. */
export const TOAST_ERROR_MAX_LENGTH = 240

export const isTranslationAccessForbiddenError = (
  error: ApolloError | Error,
): boolean => {
  if (!(error instanceof ApolloError)) {
    return false
  }

  const problem = findProblemInApolloError(error, [ProblemType.HTTP_FORBIDDEN])
  if (problem) {
    return true
  }

  if (
    error.graphQLErrors.some(
      (graphQlError) =>
        graphQlError.message.includes('403') ||
        graphQlError.message.includes('Forbidden') ||
        graphQlError.message.includes('do not have access'),
    )
  ) {
    return true
  }

  const networkError = error.networkError as { statusCode?: number } | null
  return networkError?.statusCode === 403
}

export const splitTranslationsForbiddenError = (
  error: ApolloError | undefined,
) => {
  const forbidden = Boolean(error && isTranslationAccessForbiddenError(error))
  return {
    forbiddenError: forbidden ? error : undefined,
    otherError: forbidden ? undefined : error,
  }
}

const NAMESPACE_NOT_EXTRACTED_MARKER = 'has not been extracted to Contentful'

/** No dedicated error code from the backend for this case -- match on the exception's message text instead. */
export const isNamespaceNotExtractedError = (
  error: ApolloError | Error,
): boolean => {
  if (!(error instanceof ApolloError)) {
    return false
  }

  const problem = findProblemInApolloError(error, [
    ProblemType.HTTP_BAD_REQUEST,
  ])
  if (problem?.detail?.includes(NAMESPACE_NOT_EXTRACTED_MARKER)) {
    return true
  }

  return error.graphQLErrors.some((graphQlError) =>
    graphQlError.message.includes(NAMESPACE_NOT_EXTRACTED_MARKER),
  )
}

export const shortenForToast = (text: string): string => {
  const firstLine = text.trim().split(/\r?\n/)[0] ?? ''
  if (firstLine.length <= TOAST_ERROR_MAX_LENGTH) {
    return firstLine
  }
  return `${firstLine.slice(0, TOAST_ERROR_MAX_LENGTH)}…`
}

export const getTranslationLoadErrorDetail = (
  error: ApolloError | Error,
): string => {
  if (error instanceof ApolloError) {
    const problemDetail = findProblemInApolloError(error)?.detail
    if (problemDetail) {
      return problemDetail
    }
    const fromGraphQl = error.graphQLErrors
      .map((graphQlError) => graphQlError.message)
      .filter(Boolean)
      .join('\n')
    const fromNetwork =
      error.networkError instanceof Error
        ? error.networkError.message
        : error.networkError
        ? String(error.networkError)
        : ''
    return fromGraphQl || fromNetwork || error.message || 'Unknown error'
  }

  return error.message || 'Unknown error'
}

export const getTranslationSaveErrorDetail = (err: unknown): string => {
  let raw = ''
  if (err instanceof ApolloError) {
    const problem = findProblemInApolloError(err)
    if (problem?.detail) {
      raw = problem.detail
    } else if (err.graphQLErrors?.length) {
      raw = err.graphQLErrors.map((e) => e.message).join('; ')
    } else if (err.networkError) {
      raw = err.networkError.message
    }
  }
  if (!raw && err instanceof Error) {
    raw = err.message
  }
  if (!raw) {
    raw = String(err)
  }
  return shortenForToast(raw)
}

export const getTranslationWriteErrorDetail = (
  err: unknown,
  formatMessage: FormatMessage,
): string => {
  if (err instanceof Error && isTranslationAccessForbiddenError(err)) {
    return formatMessage(m.translationSaveAccessForbidden)
  }
  const detail = getTranslationSaveErrorDetail(err)
  return detail.includes(TRANSLATION_WRITES_DISABLED_ERROR)
    ? formatMessage(m.translationWritesDisabled)
    : detail
}
