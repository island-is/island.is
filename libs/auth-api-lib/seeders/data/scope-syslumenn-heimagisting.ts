import { compose, createScope } from './helpers'

export const up = compose(
  createScope({
    name: '@syslumenn.is/heimagisting',
    displayName: 'Heimagisting',
    description: 'Bakendascope fyrir heimagistingu',
    addToClients: ['@island.is/clients/application-system'],
    accessControlled: false,
  }),
)
