import {
  ApolloClient,
  ApolloLink,
  defaultDataIdFromObject,
  HttpLink,
  InMemoryCache,
  Observable,
  ServerError,
  ServerParseError,
} from '@apollo/client'
import * as WebBrowser from 'expo-web-browser'
import { setContext } from '@apollo/client/link/context'
import { onError } from '@apollo/client/link/error'
import { RetryLink } from '@apollo/client/link/retry'
import { MMKVStorageWrapper, persistCache } from 'apollo3-cache-persist'
import { config, getConfig } from '../config'
import { LOCK_SCREEN_SUPPRESS_MAX_MS } from '../constants/auth'
import { environments } from '../constants/environments'
import { setInitializer } from './client-instance'
import { getAuthStoreRef } from '../stores/auth-store-ref'
import { environmentStore } from '../stores/environment-store'
import { createEncryptedMMKVStorage } from '../stores/mmkv'
import { offlineStore } from '../stores/offline-store'
import { NetworkError } from '../utils/errors'
import { getCustomUserAgent } from '../utils/user-agent'
import { GenericUserLicense } from './types/schema'
import { createNetworkStatusNotifier } from 'react-apollo-network-status'

export function cognitoAuthUrl() {
  const url = `https://cognito.shared.devland.is/login`
  const params = {
    approval_prompt: 'prompt',
    client_id: config.cognitoClientId,
    redirect_uri: `${config.bundleId}://cognito`,
    response_type: 'token',
    scope: 'openid',
    state: 'state',
  }
  return `${url}?${new URLSearchParams(params)}`
}

const NetworkStatusNotifier = createNetworkStatusNotifier()

export const useApolloNetworkStatus =
  NetworkStatusNotifier.useApolloNetworkStatus

// Opened on import, so a logout clears it also before the client exists.
const apolloMMKVStorage = createEncryptedMMKVStorage()
let didReportSaveFailure = false

const httpLink = new HttpLink({
  uri() {
    return `${getConfig().apiUrl.replace(/\/$/, '')}/graphql`
  },
  fetch,
})

const retryLink = new RetryLink({
  attempts: {
    max: 3,
    retryIf(err, _operation) {
      if (err?.length === 0 || !err) {
        return true
      }
      return false
    },
  },
})

let cognitoBrowserOpen = false

const triggerCognitoReauth = ({
  clearStaleToken,
}: {
  clearStaleToken: boolean
}) => {
  if (clearStaleToken) {
    environmentStore.setState({ cognito: null })
  }
  const redirectUrl = cognitoAuthUrl()
  getAuthStoreRef().setState({ cognitoAuthUrl: redirectUrl })
  if (
    config.isTestingApp &&
    getAuthStoreRef().getState().authorizeResult &&
    !cognitoBrowserOpen
  ) {
    cognitoBrowserOpen = true
    // Suppress app-lock: iOS Keychain autofill backgrounds the app and would
    // otherwise dismiss the FORM_SHEET webview via the AppState listener.
    getAuthStoreRef().setState({
      lockScreenSuppressedUntil: Date.now() + LOCK_SCREEN_SUPPRESS_MAX_MS,
    })
    WebBrowser.openBrowserAsync(redirectUrl, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.FORM_SHEET,
    })
      .finally(() => {
        cognitoBrowserOpen = false
        getAuthStoreRef().setState({ lockScreenSuppressedUntil: undefined })
      })
      .catch(() => void 0)
  }
}

// Tag each GenericUserLicense in the response with the locale used to fetch it.
// Lets the cache key include the locale so entities for different locales don't
// overwrite each other in normalised storage.
const licenseLocaleTagLink = new ApolloLink((operation, forward) => {
  const locale = (operation.variables as { locale?: string } | undefined)
    ?.locale
  return forward(operation).map((response) => {
    const collection = response.data?.genericLicenseCollection
    const licenses = collection?.licenses
    if (!locale || !collection || !Array.isArray(licenses)) {
      return response
    }
    return {
      ...response,
      data: {
        ...response.data,
        genericLicenseCollection: {
          ...collection,
          licenses: licenses.map((license: Record<string, unknown>) => ({
            ...license,
            __locale: locale,
          })),
        },
      },
    }
  })
})

const errorLink = onError(({ graphQLErrors, networkError, operation }) => {
  if (graphQLErrors) {
    graphQLErrors.map((graphQLError) =>
      console.log(`[GraphQL error]: ${JSON.stringify(graphQLError, null, 2)}`),
    )
  }

  if (networkError) {
    // Cognito proxy served the HTML login page
    if (networkError.name === 'ServerParseError') {
      const parseError = networkError as ServerParseError
      const isCognitoLogin = parseError.bodyText.includes('cognito-login.css')
      const isCognitoRedirect = parseError?.response?.url?.includes('cognito')
      if (isCognitoLogin || isCognitoRedirect) {
        triggerCognitoReauth({ clearStaleToken: false })
        return
      }
    }

    // 401 from the Cognito proxy (non-prod only).
    if (
      networkError.name === 'ServerError' &&
      (networkError as ServerError).statusCode === 401 &&
      environmentStore.getState().environment.idsIssuer !==
        environments.prod.idsIssuer
    ) {
      triggerCognitoReauth({ clearStaleToken: true })
      return
    }

    console.log(`[Network error]: ${networkError}`)
  }
})

/** What a request fails with while the app is open without a connection. */
const offlineSessionError = () =>
  new NetworkError('The app is open without a connection')

/**
 * Open without a connection, the app shows what it has saved and sends
 * nothing until it connects: each request fails at once, as without one.
 */
const offlineSessionLink = new ApolloLink((operation, forward) => {
  if (!offlineStore.getState().isOfflineSession) {
    return forward(operation)
  }
  return new Observable((observer) => {
    observer.error(offlineSessionError())
  })
})

/**
 * A locked native login has no tokens until the lock screen unlocks it, so
 * requests wait instead of failing. Logging out ends the wait too, and so
 * does opening the app without a connection, which fails them.
 */
const waitForNativeUnlock = () => {
  const store = getAuthStoreRef()
  const isLocked = () => {
    const { authorizeResult, nativeUser } = store.getState()
    return (
      !authorizeResult &&
      !!nativeUser &&
      !offlineStore.getState().isOfflineSession
    )
  }
  if (!isLocked()) {
    return Promise.resolve()
  }
  return new Promise<void>((resolve) => {
    const check = () => {
      if (!isLocked()) {
        unsubscribeAuth()
        unsubscribeOffline()
        resolve()
      }
    }
    const unsubscribeAuth = store.subscribe(check)
    const unsubscribeOffline = offlineStore.subscribe(check)
  })
}

export const getAndRefreshToken = async () => {
  await waitForNativeUnlock()
  if (offlineStore.getState().isOfflineSession) {
    throw offlineSessionError()
  }
  const { refresh } = getAuthStoreRef().getState()
  let { authorizeResult } = getAuthStoreRef().getState()

  const timeUntilExpiration =
    new Date(authorizeResult?.accessTokenExpirationDate ?? 0).getTime() -
    Date.now()
  const isTokenPerhapsExpired = timeUntilExpiration < 5 * 1000
  const isTokenCloseToExpiring = timeUntilExpiration < 60 * 1000
  if (isTokenPerhapsExpired) {
    // get a new token to be safe
    await refresh()
    // The app can lock and open without a connection meanwhile.
    if (offlineStore.getState().isOfflineSession) {
      throw offlineSessionError()
    }
    authorizeResult = getAuthStoreRef().getState().authorizeResult
  } else if (isTokenCloseToExpiring) {
    // expires in less than 60 seconds, so refresh in the background
    refresh().catch((err: Error) => {
      console.error('Failed to refresh token in the background', err)
    })
  }

  return authorizeResult?.accessToken
}

const authLink = setContext(async (_, { headers }) => {
  const token = await getAndRefreshToken()

  return {
    headers: {
      ...headers,
      authorization: `Bearer ${token}`,
      'X-Cognito-Token': `Bearer ${
        environmentStore.getState().cognito?.accessToken
      }`,
      'User-Agent': getCustomUserAgent(),
      cookie: [getAuthStoreRef().getState().cookies]
        .filter((x) => String(x) !== '')
        .join('; '),
    },
  }
})

export const archivedCache = new Map()

const cache = new InMemoryCache({
  // Union/interface types need possibleTypes so the cache can match inline
  // fragments when reading; without it a union member's fields (e.g. the
  // health message content segments) come back undefined.
  possibleTypes: {
    HealthDirectorateHealthConversationMessageContent: [
      'HealthDirectorateHealthConversationTextContent',
      'HealthDirectorateHealthConversationSegmentedContent',
      'HealthDirectorateHealthConversationVideoContent',
    ],
  },
  dataIdFromObject: (object) => {
    switch (object.__typename) {
      case 'VehiclesVehicle':
        return `VehiclesVehicle:${object.permno}`
      case 'VehicleMileageDetail':
        return `VehicleMileageDetail:${object.internalId}`
      default:
        return defaultDataIdFromObject(object)
    }
  },
  typePolicies: {
    Query: {
      fields: {
        userNotifications: {
          merge: true,
        },
        // The paginated wrapper has no id, so Apollo needs an explicit merge.
        healthDirectoratePaginatedHealthConversations: {
          merge: true,
        },
        getUserProfile: {
          merge: true,
        },
        nationalRegistryPerson: {
          merge: false,
        },
        // Client-only, written by the health overview. Defaults to null so a
        // cache-only read before the first write does not warn.
        healthBasicInfoFetchedAt: {
          read: (value: string | null = null) => value,
        },
        // The as-of date is always "now", so keying by it would leave a dead
        // ROOT_QUERY entry behind on every fetch. One consumer, one entry.
        rightsPortalUserDentistRegistration: {
          keyArgs: false,
        },
        rightsPortalPaymentOverview: {
          keyArgs: false,
        },
      },
    },
    // UserProfile has no `id`, so without this it is stored inline under
    // getUserProfile and mutation results (and optimistic responses) never
    // reach it. Keyed by nationalId, updateProfile merges in automatically.
    UserProfile: {
      keyFields: ['nationalId'],
    },
    // Category rows are keyed by their `key` so optimistic updates and mutation
    // results merge into the notification settings query.
    NotificationCategorySetting: {
      keyFields: ['key'],
    },
    DocumentV2: {
      fields: {
        archived: {
          read(_value, { readField, variables }) {
            const defaultState = !!variables?.input?.archived
            const id = readField('id')

            if (!archivedCache.has(id)) {
              archivedCache.set(id, defaultState)
            }

            return archivedCache.get(id)
          },
        },
      },
    },
    // Custom cache key for GenericUserLicense.
    // The backend does not expose a single stable id, so we synthesise one from
    // license.type and payload.metadata.licenseId. We also append the locale
    // (injected by licenseLocaleTagLink) so entities fetched in different
    // locales don't overwrite each other.
    GenericUserLicense: {
      keyFields: (object) => {
        const licenseType = (object as GenericUserLicense).license?.type
        const licenseId = (object as GenericUserLicense).payload?.metadata
          ?.licenseId
        const locale = (object as { __locale?: string }).__locale

        const baseKey =
          licenseType && licenseId
            ? // Composite key ensures no collisions between different license types
              // that might share the same licenseId.
              `${licenseType}:${licenseId}`
            : // Fallback when type is missing but licenseId is still unique enough.
              licenseId ??
              // Last resort – let Apollo fall back to its default normalisation.
              defaultDataIdFromObject(object) ??
              undefined

        if (!baseKey) {
          return undefined
        }
        return locale ? `${baseKey}:${locale}` : baseKey
      },
    },
  },
})

// Re-export from client-instance for backward compatibility
export { getApolloClientAsync, getApolloClient } from './client-instance'

const initializeApolloClient = async () => {
  await persistCache({
    cache,
    // No size limit: past one (1 MB by default) the library deletes the saved
    // cache and stops saving, so the app opens with nothing, offline too.
    maxSize: false,
    storage: new MMKVStorageWrapper({
      getItem: async (key) => {
        const value = await apolloMMKVStorage.getStringAsync(key)
        return value ?? null
      },
      setItem: async (key, value) => {
        const isSaved = (await apolloMMKVStorage.setItem(key, value)) === true
        // Once: it's saved again a second after each change.
        if (!isSaved && !didReportSaveFailure) {
          didReportSaveFailure = true
          console.error('Failed to save the cache')
        }
        return isSaved
      },
      removeItem: async (key) => {
        await apolloMMKVStorage.removeItem(key)
        return true
      },
    }),
  })

  return new ApolloClient({
    link: ApolloLink.from([
      offlineSessionLink,
      retryLink,
      errorLink,
      authLink,
      licenseLocaleTagLink,
      httpLink,
    ]),
    defaultOptions: {
      watchQuery: {
        fetchPolicy: 'cache-and-network',
      },
    },
    cache,
  })
}

// Register the initializer so client-instance can create the client on demand
setInitializer(initializeApolloClient)
