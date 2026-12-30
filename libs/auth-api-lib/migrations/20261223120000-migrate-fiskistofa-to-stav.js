'use strict'

const { QueryTypes } = require('sequelize')

/**
 * Fiskistofa merges into Stofnun atvinnuveganna (STAV). STAV's scopes run side by side with
 * Fiskistofa's until STAV's systems have switched, so nobody has to grant delegations again.
 *
 * For every Fiskistofa scope in SCOPE_MAP this:
 * - creates the STAV scope from the Fiskistofa scope, or, if STAV already created it in the
 *   admin portal, copies the Fiskistofa delegation and access settings onto it
 * - adds the STAV scope to clients on other domains that have the Fiskistofa scope
 * - copies valid custom delegations to the STAV domain, one delegation per (from, to)
 * - stops new grants of the Fiskistofa scope. Existing delegations keep working at login.
 *
 * Without the Fiskistofa domain (e.g. a fresh local database) this is a no-op. If Fiskistofa
 * exists but the STAV domain doesn't, it throws so the migration is retried once the domain
 * has been created in the admin portal.
 */

const OLD_DOMAIN = '@fiskistofa.is'
const NEW_DOMAIN = '@stav.is'

// STAV chose its own names, so they can't be derived from Fiskistofa's.
const SCOPE_MAP = {
  '@fiskistofa.is/aflaskraning': '@stav.is/aflaskraning',
  '@fiskistofa.is/byggdakvoti': '@stav.is/byggdakvoti',
  '@fiskistofa.is/eftirlitskerfi': '@stav.is/eftirlitskerfi',
  '@fiskistofa.is/fishing-license': '@stav.is/veidileyfi',
  '@fiskistofa.is/millifaerslukerfi': '@stav.is/millifaerslur',
  '@fiskistofa.is/tilbodsmarkadur': '@stav.is/tilbodsmarkadur',
  '@fiskistofa.is/veidivottord': '@stav.is/veidivottord',
  '@fiskistofa.is/vorid': '@stav.is/vorid',
  '@fiskistofa.is/vor:nyting': '@stav.is/vorid:nyting',
  '@fiskistofa.is/vor:undirritunarheimildir':
    '@stav.is/vorid:undirritunarheimildir',
}

const DISPLAY_NAMES = {
  '@stav.is/vorid': 'Vorið',
  '@stav.is/vorid:nyting': 'Vorið – Nýting',
  '@stav.is/vorid:undirritunarheimildir': 'Vorið – Undirritunarheimildir',
}

// Settings that decide who gets the scope through a delegation, so a STAV scope gives the
// same access as the Fiskistofa scope it replaces.
const SYNCED_SETTINGS = [
  'grant_to_authenticated_user',
  'grant_to_legal_guardians',
  'grant_to_procuring_holders',
  'grant_to_personal_representatives',
  'allow_explicit_delegation_grant',
  'automatic_delegation_grant',
  'also_for_delegated_user',
  'is_access_controlled',
  'requires_confirmation',
]

// Tables that link rows to a scope, with the column holding the scope name.
const SCOPE_LINKS = [
  ['api_scope_delegation_types', 'api_scope_name'],
  ['api_scope_user_claim', 'api_scope_name'],
  ['api_scope_user_access', 'scope'],
  ['api_scope_category', 'scope_name'],
  ['api_scope_tag', 'scope_name'],
  ['personal_representative_scope_permission', 'api_scope_name'],
]

// Only for scopes this creates: a scope STAV made already has its own API resource, and
// Fiskistofa's would add Fiskistofa's API to its tokens' audience.
const CREATED_SCOPE_LINKS = [['api_resource_scope', 'scope_name']]

const VALID_NOW = `(ds.valid_to IS NULL OR ds.valid_to > NOW())`

module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const query = (sql, bind = {}) =>
        queryInterface.sequelize.query(sql, {
          transaction,
          bind,
          type: QueryTypes.SELECT,
        })

      const columnsOf = async (table) =>
        (
          await query(
            `SELECT column_name FROM information_schema.columns
             WHERE table_schema = current_schema() AND table_name = $table::text
             ORDER BY ordinal_position`,
            { table },
          )
        ).map((c) => c.column_name)

      const domains = await query(
        `SELECT name FROM domain WHERE name IN ($oldDomain::text, $newDomain::text)`,
        { oldDomain: OLD_DOMAIN, newDomain: NEW_DOMAIN },
      )
      if (!domains.some((d) => d.name === OLD_DOMAIN)) {
        console.log(`No ${OLD_DOMAIN} domain, nothing to migrate`)
        return
      }
      if (!domains.some((d) => d.name === NEW_DOMAIN)) {
        throw new Error(
          `Domain ${NEW_DOMAIN} does not exist, create it in the admin portal before migrating ${OLD_DOMAIN}`,
        )
      }

      const unmapped = await query(
        `SELECT s.name, COUNT(ds.id)::int AS delegations
         FROM api_scope s
         LEFT JOIN delegation_scope ds ON ds.scope_name = s.name AND ${VALID_NOW}
         WHERE s.domain_name = $oldDomain::text AND s.archived IS NULL
           AND NOT (s.name = ANY($mapped::text[]))
         GROUP BY s.name`,
        { oldDomain: OLD_DOMAIN, mapped: Object.keys(SCOPE_MAP) },
      )
      if (unmapped.some((s) => s.delegations > 0)) {
        throw new Error(
          `${OLD_DOMAIN} scopes with valid delegations are missing from SCOPE_MAP: ${JSON.stringify(
            unmapped,
          )}`,
        )
      }
      if (unmapped.length > 0) {
        console.log(
          `Not migrating ${OLD_DOMAIN} scopes without delegations`,
          unmapped.map((s) => s.name),
        )
      }

      const scopeColumns = await columnsOf('api_scope')
      const migrated = []
      const groupIds = new Map()

      // Finds or creates the STAV group matching a Fiskistofa group, by name.
      const newGroupId = async (oldGroupId) => {
        if (!groupIds.has(oldGroupId)) {
          const [existing] = await query(
            `SELECT n.id FROM api_scope_group n
             JOIN api_scope_group o ON o.name = n.name
             WHERE o.id = $oldGroupId::uuid AND n.domain_name = $newDomain::text`,
            { oldGroupId, newDomain: NEW_DOMAIN },
          )
          if (existing) {
            groupIds.set(oldGroupId, existing.id)
          } else {
            const [created] = await query(
              `INSERT INTO api_scope_group (id, name, display_name, description, "order", domain_name, created, modified)
               SELECT uuid_generate_v4(), name, display_name, description, "order", $newDomain::text, NOW(), NOW()
               FROM api_scope_group WHERE id = $oldGroupId::uuid
               RETURNING id, name`,
              { oldGroupId, newDomain: NEW_DOMAIN },
            )
            await query(
              `INSERT INTO translation (language, class_name, key, property, value, created, modified)
               SELECT language, class_name, $newKey::text, property, value, NOW(), NOW()
               FROM translation WHERE class_name = 'apiscopegroup' AND key = $oldKey::text
               ON CONFLICT DO NOTHING`,
              { oldKey: oldGroupId, newKey: created.id },
            )
            console.log(`Created scope group ${created.name} on ${NEW_DOMAIN}`)
            groupIds.set(oldGroupId, created.id)
          }
        }
        return groupIds.get(oldGroupId)
      }

      for (const [oldScope, newScope] of Object.entries(SCOPE_MAP)) {
        const [oldRow] = await query(
          `SELECT * FROM api_scope WHERE name = $oldScope::text AND archived IS NULL`,
          { oldScope },
        )
        if (!oldRow) {
          console.log(`Scope ${oldScope} does not exist, skipping`)
          continue
        }

        const [newRow] = await query(
          `SELECT * FROM api_scope WHERE name = $newScope::text`,
          { newScope },
        )

        if (newRow && newRow.domain_name !== NEW_DOMAIN) {
          throw new Error(
            `Scope ${newScope} exists on domain ${newRow.domain_name}, expected ${NEW_DOMAIN}`,
          )
        }
        if (newRow?.archived) {
          throw new Error(
            `Scope ${newScope} is archived, restore it in the admin portal before migrating ${oldScope}`,
          )
        }

        if (!newRow) {
          const values = scopeColumns.map((column) => {
            switch (column) {
              case 'name':
                return '$newScope::text'
              case 'domain_name':
                return '$newDomain::text'
              case 'display_name':
                return 'COALESCE($displayName::text, display_name)'
              case 'group_id':
                return '$groupId::uuid'
              case 'created':
              case 'modified':
                return 'NOW()'
              case 'archived':
                return 'NULL'
              default:
                return `"${column}"`
            }
          })
          await query(
            `INSERT INTO api_scope (${scopeColumns
              .map((c) => `"${c}"`)
              .join(', ')})
             SELECT ${values.join(
               ', ',
             )} FROM api_scope WHERE name = $oldScope::text`,
            {
              oldScope,
              newScope,
              newDomain: NEW_DOMAIN,
              displayName: DISPLAY_NAMES[newScope] ?? null,
              groupId: oldRow.group_id
                ? await newGroupId(oldRow.group_id)
                : null,
            },
          )
          await query(
            `INSERT INTO translation (language, class_name, key, property, value, created, modified)
             SELECT language, class_name, $newScope::text, property, value, NOW(), NOW()
             FROM translation WHERE class_name = 'apiscope' AND key = $oldScope::text
             ON CONFLICT DO NOTHING`,
            { oldScope, newScope },
          )
          console.log(`Created scope ${newScope} from ${oldScope}`)
        } else {
          const changed = SYNCED_SETTINGS.filter(
            (column) => oldRow[column] !== newRow[column],
          )
          const displayName = DISPLAY_NAMES[newScope]
          if (
            changed.length > 0 ||
            (displayName && newRow.display_name !== displayName)
          ) {
            await query(
              `UPDATE api_scope n
               SET ${SYNCED_SETTINGS.map((c) => `"${c}" = o."${c}"`).join(
                 ', ',
               )},
                   display_name = COALESCE($displayName::text, n.display_name),
                   modified = NOW()
               FROM api_scope o
               WHERE n.name = $newScope::text AND o.name = $oldScope::text`,
              { oldScope, newScope, displayName: displayName ?? null },
            )
          }
          console.log(
            `Scope ${newScope} already exists, settings copied from ${oldScope}`,
            Object.fromEntries(
              changed.map((c) => [c, { from: newRow[c], to: oldRow[c] }]),
            ),
          )

          // The STAV scope gets exactly the Fiskistofa delegation types, matching the
          // grant_to_* settings copied above.
          const removed = await query(
            `DELETE FROM api_scope_delegation_types n
             WHERE n.api_scope_name = $newScope::text
               AND NOT EXISTS (
                 SELECT 1 FROM api_scope_delegation_types o
                 WHERE o.api_scope_name = $oldScope::text AND o.delegation_type = n.delegation_type
               )
             RETURNING delegation_type`,
            { oldScope, newScope },
          )
          if (removed.length > 0) {
            console.log(
              `Removed delegation types from ${newScope} that ${oldScope} doesn't have`,
              removed.map((r) => r.delegation_type),
            )
          }
        }

        for (const [table, scopeColumn] of newRow
          ? SCOPE_LINKS
          : [...SCOPE_LINKS, ...CREATED_SCOPE_LINKS]) {
          const columns = await columnsOf(table)
          const values = columns.map((column) => {
            if (column === scopeColumn) return '$newScope::text'
            if (column === 'id') return 'uuid_generate_v4()'
            if (column === 'created' || column === 'modified') return 'NOW()'
            return `"${column}"`
          })
          const inserted = await query(
            `INSERT INTO ${table} (${columns.map((c) => `"${c}"`).join(', ')})
             SELECT ${values.join(
               ', ',
             )} FROM ${table} WHERE "${scopeColumn}" = $oldScope::text
             ON CONFLICT DO NOTHING
             RETURNING 1`,
            { oldScope, newScope },
          )
          if (inserted.length > 0) {
            console.log(
              `Copied ${inserted.length} ${table} rows to ${newScope}`,
            )
          }
        }

        const clients = await query(
          `INSERT INTO client_allowed_scope (client_id, scope_name, created, modified)
           SELECT cas.client_id, $newScope::text, NOW(), NOW()
           FROM client_allowed_scope cas
           JOIN client c ON c.client_id = cas.client_id
           WHERE cas.scope_name = $oldScope::text AND c.domain_name IS DISTINCT FROM $oldDomain::text
           ON CONFLICT DO NOTHING
           RETURNING client_id`,
          { oldScope, newScope, oldDomain: OLD_DOMAIN },
        )
        if (clients.length > 0) {
          console.log(
            `Allowed ${newScope} for clients that have ${oldScope}`,
            clients.map((c) => c.client_id),
          )
        }

        migrated.push([oldScope, newScope])
      }

      if (migrated.length === 0) {
        console.log('No scopes to migrate')
        return
      }

      const bind = {
        oldScopes: migrated.map(([o]) => o),
        newScopes: migrated.map(([, n]) => n),
        newDomain: NEW_DOMAIN,
      }
      const scopeMap = `UNNEST($oldScopes::text[], $newScopes::text[]) AS m(old_scope, new_scope)`

      // The tables are large and the rows this inserts aren't in the planner's statistics,
      // so it would pick nested loops that scan delegation_scope once per delegation.
      await query(`SET LOCAL enable_nestloop = off`)

      // One STAV delegation per (from, to), from the earliest one with a valid Fiskistofa
      // scope: a delegation without a domain can share (from, to) with a Fiskistofa one.
      const delegations = await query(
        `INSERT INTO delegation (id, from_national_id, from_display_name, to_national_id, to_name, created_by_national_id, domain_name, created, modified)
         SELECT uuid_generate_v4(), s.from_national_id, s.from_display_name, s.to_national_id, s.to_name,
                s.created_by_national_id, $newDomain::text, s.created, s.modified
         FROM (
           SELECT DISTINCT ON (d.from_national_id, d.to_national_id) d.*
           FROM delegation d
           JOIN delegation_scope ds ON ds.delegation_id = d.id
           WHERE ds.scope_name = ANY($oldScopes::text[]) AND ${VALID_NOW}
           ORDER BY d.from_national_id, d.to_national_id, d.created, d.id
         ) s
         WHERE NOT EXISTS (
           SELECT 1 FROM delegation n
           WHERE n.domain_name = $newDomain::text
             AND n.from_national_id = s.from_national_id
             AND n.to_national_id = s.to_national_id
         )
         ON CONFLICT DO NOTHING
         RETURNING id`,
        bind,
      )
      console.log(`Created ${delegations.length} delegations on ${NEW_DOMAIN}`)

      // Per STAV delegation and scope, the Fiskistofa grant that is valid the longest, where
      // the STAV delegation has no grant of that scope lasting as long. has_grant: it has
      // one that expired or ends sooner.
      const missingGrants = `
        WITH existing AS MATERIALIZED (
          SELECT delegation_id, scope_name, bool_or(valid_to IS NULL) AS open_ended, max(valid_to) AS valid_to
          FROM delegation_scope
          WHERE scope_name = ANY($newScopes::text[])
          GROUP BY delegation_id, scope_name
        ), granted AS MATERIALIZED (
          SELECT DISTINCT ON (n.id, m.new_scope)
                 n.id AS delegation_id, m.new_scope, ds.valid_from, ds.valid_to, ds.created, ds.modified
          FROM delegation d
          JOIN delegation_scope ds ON ds.delegation_id = d.id
          JOIN ${scopeMap} ON m.old_scope = ds.scope_name
          JOIN delegation n ON n.domain_name = $newDomain::text
            AND n.from_national_id = d.from_national_id
            AND n.to_national_id = d.to_national_id
          WHERE ${VALID_NOW}
          ORDER BY n.id, m.new_scope, ds.valid_to DESC NULLS FIRST
        )
        SELECT g.*, e.delegation_id IS NOT NULL AS has_grant
        FROM granted g
        LEFT JOIN existing e ON e.delegation_id = g.delegation_id AND e.scope_name = g.new_scope
        WHERE e.delegation_id IS NULL
           OR NOT (e.open_ended OR (g.valid_to IS NOT NULL AND e.valid_to >= g.valid_to))`

      // A STAV grant that expired or ends sooner is extended rather than doubled.
      const extended = await query(
        `UPDATE delegation_scope x
         SET valid_to = s.valid_to, modified = NOW()
         FROM (${missingGrants}) s
         WHERE s.has_grant AND x.delegation_id = s.delegation_id AND x.scope_name = s.new_scope
         RETURNING x.id`,
        bind,
      )
      console.log(
        `Extended ${extended.length} delegation scopes on ${NEW_DOMAIN}`,
      )

      // delegation_scope has no unique (delegation_id, scope_name) constraint.
      const delegationScopes = await query(
        `INSERT INTO delegation_scope (id, delegation_id, scope_name, valid_from, valid_to, created, modified)
         SELECT uuid_generate_v4(), s.delegation_id, s.new_scope, s.valid_from, s.valid_to, s.created, s.modified
         FROM (${missingGrants}) s
         WHERE NOT s.has_grant
         RETURNING id`,
        bind,
      )
      console.log(
        `Created ${delegationScopes.length} delegation scopes on ${NEW_DOMAIN}`,
      )

      // The delegation index is rebuilt for a person only when it's due: make it due now
      // for everyone who got a STAV grant, so their next login indexes it.
      const reindexed = await query(
        `UPDATE delegation_index_meta SET next_reindex = NOW()
         WHERE national_id IN (
           SELECT DISTINCT n.to_national_id FROM delegation n
           JOIN delegation_scope ds ON ds.delegation_id = n.id
           WHERE n.domain_name = $newDomain::text AND ds.scope_name = ANY($newScopes::text[])
         )
         AND next_reindex > NOW()
         RETURNING 1`,
        bind,
      )
      console.log(`Marked ${reindexed.length} people for delegation reindexing`)
      await query(`SET LOCAL enable_nestloop = on`)

      const counts = await query(
        `SELECT m.old_scope, m.new_scope,
           (SELECT COUNT(*)::int FROM delegation_scope ds WHERE ds.scope_name = m.old_scope AND ${VALID_NOW}) AS old_count,
           (SELECT COUNT(*)::int FROM delegation_scope ds WHERE ds.scope_name = m.new_scope AND ${VALID_NOW}) AS new_count
         FROM ${scopeMap}`,
        bind,
      )
      console.log('Valid delegation scopes per scope', counts)

      const closed = await query(
        `UPDATE api_scope SET allow_explicit_delegation_grant = false, modified = NOW()
         WHERE name = ANY($oldScopes::text[]) AND allow_explicit_delegation_grant
         RETURNING name`,
        bind,
      )
      console.log(
        'Stopped new delegation grants for',
        closed.map((s) => s.name),
      )
    })
  },

  down: () => {
    // It's impossible to know which STAV delegations were granted by users after the
    // migration, thus it's impossible to revert it.
  },
}
