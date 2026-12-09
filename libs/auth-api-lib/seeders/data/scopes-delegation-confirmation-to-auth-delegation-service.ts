import { addScopesToClient } from './helpers'

export const up = addScopesToClient({
  clientId: '@island.is/clients/auth-delegation-service',
  scopeNames: ['@island.is/auth/delegation-confirmation'],
})
