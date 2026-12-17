import { ApiScope } from '../api.scope'
import { ApplicationScope } from '../application.scope'

export const formSystemScopes = [
  ApplicationScope.read,
  ApplicationScope.write,
  ApiScope.assets,
  ApiScope.meDetails,
  ApiScope.vehicles,
  ApiScope.ships,
]
