import { createScope } from './helpers'

export const up = createScope({
  name: '@island.is/uos-licenses',
  displayName: 'Umhverfis- og orkustofnun',
  description: 'Skráningar og leyfi fyrirtækis hjá Umhverfis- og orkustofnun',

  delegation: {
    custom: true,
    procuringHolders: true,
  },
  addToClients: ['@island.is/web'],
})
