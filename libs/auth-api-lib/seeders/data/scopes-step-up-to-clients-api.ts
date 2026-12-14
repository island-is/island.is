import { QueryInterface } from 'sequelize'

import {
  addScopesToClient,
  CIBA_GRANT_TYPE,
  compose,
  createCibaGrantType,
} from './helpers'
import { safeBulkInsert } from './helpers/safeBulkInsert'

const CLIENT_ID = '@island.is/clients/api'

/** The GraphQL API starts step-ups with its own client. */
const addCibaGrantType = (queryInterface: QueryInterface) =>
  safeBulkInsert(
    queryInterface,
    'client_grant_type',
    [{ client_id: CLIENT_ID, grant_type: CIBA_GRANT_TYPE }],
    // eslint-disable-next-line @typescript-eslint/naming-convention
    ({ client_id, grant_type }) =>
      `adding grant type ${grant_type} to client ${client_id}`,
  )

export const up = compose(
  createCibaGrantType,
  addCibaGrantType,
  addScopesToClient({
    clientId: CLIENT_ID,
    scopeNames: ['@island.is/auth/step-up'],
  }),
)
