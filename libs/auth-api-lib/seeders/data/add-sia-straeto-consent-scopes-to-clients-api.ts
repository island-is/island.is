import { addScopesToClient, compose } from './helpers'

export const up = compose(
  addScopesToClient({
    clientId: '@island.is/clients/api',
    scopeNames: [
      '@tr.is/midlaupplysingumtilstraeto:read',
      '@tr.is/midlaupplysingumtilstraeto:write',
    ],
  }),
)
