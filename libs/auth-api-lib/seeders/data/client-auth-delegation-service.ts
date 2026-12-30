import { compose, createCibaGrantType, createClient } from './helpers'

/**
 * delegation-api's own client. It replaces `@island.is/clients/delegation-confirmation`
 * for confirming sensitive delegations. The secret is created in the IDS admin.
 */
export const up = compose(
  createCibaGrantType,
  createClient({
    clientId: '@island.is/clients/auth-delegation-service',
    clientType: 'machine',
    displayName: 'Umboðsþjónusta',
    description:
      'delegation-api: staðfestir viðkvæm umboð með rafrænum skilríkjum veitanda (CIBA).',
    grantTypes: ['urn:openid:params:grant-type:ciba'],
    allowedScopes: ['openid'],
  }),
)
