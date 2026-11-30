import { QueryInterface } from 'sequelize'

import { addScopesToClient, compose, createScope } from './helpers'

/**
 * The scope of the token from approving a biometric key in the app: it carries
 * the key's thumbprint and is good only for registering that key.
 */
const SCOPE = '@island.is/native-app/biometric-key'
const CLIENT_IDS = ['@island.is/native-app', '@island.is/island.dev-appid']

const addToExistingClients = async (queryInterface: QueryInterface) => {
  for (const clientId of CLIENT_IDS) {
    const [
      clients,
    ] = await queryInterface.sequelize.query(
      'select 1 from client where client_id = :clientId',
      { replacements: { clientId } },
    )
    if (clients.length === 0) {
      console.log(`Skipping "${clientId}": the client does not exist here.`)
      continue
    }
    await addScopesToClient({ clientId, scopeNames: [SCOPE] })(queryInterface)
  }
}

export const up = compose(
  createScope({
    name: SCOPE,
    displayName: {
      is: 'Lífkenni í Ísland.is appinu',
      en: 'Biometrics in the Ísland.is app',
    },
    description: {
      is: 'Staðfestir nýjan lífkennislykil í Ísland.is appinu',
      en: 'Confirms a new biometric key in the Ísland.is app',
    },
    addToResource: '@island.is',
    claims: ['biometric_key_jkt'],
  }),
  addToExistingClients,
)
