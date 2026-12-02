import { QueryInterface, Transaction } from 'sequelize'

import {
  CIBA_GRANT_TYPE,
  compose,
  createCibaGrantType,
  createDeviceKeyGrantType,
  DEVICE_KEY_GRANT_TYPE,
} from './helpers'

/**
 * The Ísland.is app's native login moves to its own client,
 * `@island.is/native-app`, which only authenticates with a client attestation:
 * IdentityServer refuses any request from it without one. It starts as a copy
 * of `@island.is/app`, without its browser login (redirect URIs and the
 * authorization code grant) and secrets.
 *
 * `@island.is/app` and the testing client are left as they are, so current
 * builds keep working until the app ships with the new client. A later seeder
 * takes the native login off `@island.is/app`.
 */
const SOURCE_CLIENT_ID = '@island.is/app'
const CLIENT_ID = '@island.is/native-app'

const CHILD_TABLES = [
  'client_allowed_scope',
  'client_delegation_types',
  'client_claim',
  'client_allowed_cors_origin',
  'client_idp_restrictions',
]

const getColumns = async (
  queryInterface: QueryInterface,
  table: string,
  transaction: Transaction,
): Promise<string[]> => {
  const [rows] = await queryInterface.sequelize.query(
    `
      select column_name
      from information_schema.columns
      where table_schema = 'public'
        and table_name = :table
        and is_generated = 'NEVER'
        and coalesce(identity_generation, '') <> 'ALWAYS'
      order by ordinal_position
    `,
    { replacements: { table }, transaction },
  )
  return (rows as { column_name: string }[]).map((row) => row.column_name)
}

const exists = async (
  queryInterface: QueryInterface,
  sql: string,
  replacements: Record<string, unknown>,
  transaction: Transaction,
) => {
  const [rows] = await queryInterface.sequelize.query(sql, {
    replacements,
    transaction,
  })
  return rows.length > 0
}

const clientExists = (
  queryInterface: QueryInterface,
  clientId: string,
  transaction: Transaction,
) =>
  exists(
    queryInterface,
    'select 1 from client where client_id = :clientId',
    { clientId },
    transaction,
  )

/**
 * Copies the rows matching `where` in `table`, with `overrides` (column → SQL
 * expression) in place of the source's values. Timestamps become now().
 */
const copyRows = async (
  queryInterface: QueryInterface,
  transaction: Transaction,
  table: string,
  where: string,
  overrides: Record<string, string>,
  replacements: Record<string, unknown>,
) => {
  const columns = await getColumns(queryInterface, table, transaction)
  if (columns.length === 0) {
    console.log(`Skipping "${table}": the table does not exist here.`)
    return
  }

  const values = columns.map((column) => {
    if (column in overrides) return overrides[column]
    if (column === 'created' || column === 'modified') return 'now()'
    return `"${column}"`
  })

  const [inserted] = await queryInterface.sequelize.query(
    `
      insert into "${table}" (${columns.map((c) => `"${c}"`).join(', ')})
      select ${values.join(', ')}
      from "${table}"
      where ${where}
      on conflict do nothing
      returning 1
    `,
    { replacements, transaction },
  )
  console.log(`Copied ${inserted.length} rows of "${table}" to "${CLIENT_ID}".`)
}

const copyClient = async (queryInterface: QueryInterface) => {
  await queryInterface.sequelize.transaction(async (transaction) => {
    if (!(await clientExists(queryInterface, SOURCE_CLIENT_ID, transaction))) {
      console.log(`Skipping "${CLIENT_ID}": "${SOURCE_CLIENT_ID}" is missing.`)
      return
    }
    if (await clientExists(queryInterface, CLIENT_ID, transaction)) {
      console.log(`Skipping "${CLIENT_ID}": the client exists already.`)
      return
    }

    const replacements = { source: SOURCE_CLIENT_ID, target: CLIENT_ID }

    await copyRows(
      queryInterface,
      transaction,
      'client',
      'client_id = :source',
      {
        client_id: ':target',
        require_client_secret: 'true',
        require_dpop: 'true',
        allow_offline_access: 'true',
      },
      replacements,
    )

    for (const table of CHILD_TABLES) {
      await copyRows(
        queryInterface,
        transaction,
        table,
        'client_id = :source',
        { client_id: ':target' },
        replacements,
      )
    }

    await copyRows(
      queryInterface,
      transaction,
      'translation',
      `class_name = 'client' and key = :source`,
      { key: ':target' },
      replacements,
    )

    await queryInterface.sequelize.query(
      `
        insert into client_grant_type (client_id, grant_type)
        values (:target, :ciba), (:target, :deviceKey)
        on conflict do nothing
      `,
      {
        replacements: {
          ...replacements,
          ciba: CIBA_GRANT_TYPE,
          deviceKey: DEVICE_KEY_GRANT_TYPE,
        },
        transaction,
      },
    )
  })
}

export const up = compose(
  createCibaGrantType,
  createDeviceKeyGrantType,
  copyClient,
)
