import {
  environmentStore,
  useEnvironmentStore,
} from './stores/environment-store'

export { bundleId, isTestingApp, config } from './config-constants'
export type { EnvironmentId } from './config-constants'
import { config } from './config-constants'

export function useConfig() {
  const { environment } = useEnvironmentStore()
  return {
    ...config,
    ...environment,
  }
}

export function getConfig() {
  return {
    ...config,
    ...environmentStore.getState().environment,
  }
}

// The testing app's client in production, for its browser and native logins.
const TESTING_APP_PROD_CLIENT_ID = '@island.is/island.dev-appid'

/** The testing app logs in to production with a client of its own. */
export function getClientId() {
  const { isTestingApp, id, idsClientId } = getConfig()
  return isTestingApp && id === 'prod'
    ? TESTING_APP_PROD_CLIENT_ID
    : idsClientId
}

/** The client older versions' browser login used. */
export function getBrowserClientId() {
  const { isTestingApp, id, idsBrowserClientId } = getConfig()
  return isTestingApp && id === 'prod'
    ? TESTING_APP_PROD_CLIENT_ID
    : idsBrowserClientId
}
