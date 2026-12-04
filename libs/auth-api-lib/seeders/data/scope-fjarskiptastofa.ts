import { createScope } from './helpers'

export const up = createScope({
  name: '@island.is/applications/fjarskiptastofa',
  displayName: {
    is: 'Fjarskiptastofa',
    en: 'Electronic Communications Office of Iceland',
  },
  description: {
    is:
      'Umsóknir hjá Fjarskiptastofu, þar á meðal sjálfsmat um net- og upplýsingaöryggi',
    en:
      'Applications at the Electronic Communications Office of Iceland, including the network and information security self-assessment',
  },

  delegation: {
    custom: true,
    procuringHolders: true,
  },
  addToClients: ['@island.is/web'],
})
