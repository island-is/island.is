import { createScope } from './helpers'

export const up = createScope({
  name: '@island.is/applications/fjarskiptastofa-self-assessment',
  displayName: {
    is: 'Fjarskiptastofa',
    en: 'Electronic Communications Office of Iceland',
  },
  description: {
    is: 'Sjálfsmat um net- og upplýsingaöryggi',
    en: 'Network and information security self-assessment',
  },

  delegation: {
    custom: true,
    procuringHolders: true,
  },
  addToClients: ['@island.is/web'],
})
