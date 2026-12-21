'use strict'

// Indexes the seeded custom delegations in `delegation_index`, so services
// that look up delegations through the delegation API find them locally.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.query(`
      INSERT INTO delegation_index
        (from_national_id, to_national_id, provider, type,
         custom_delegation_scopes, valid_to, created, modified)
      SELECT
        d.from_national_id,
        d.to_national_id,
        'delegationdb',
        'Custom',
        array_agg(DISTINCT ds.scope_name ORDER BY ds.scope_name)::varchar[],
        CASE WHEN bool_or(ds.valid_to IS NULL) THEN NULL ELSE max(ds.valid_to) END,
        now(),
        now()
      FROM delegation d
      JOIN delegation_scope ds ON ds.delegation_id = d.id
      WHERE ds.valid_to IS NULL OR ds.valid_to > now()
      GROUP BY d.from_national_id, d.to_national_id
      ON CONFLICT (to_national_id, from_national_id, provider, type)
      DO UPDATE SET
        custom_delegation_scopes = EXCLUDED.custom_delegation_scopes,
        valid_to = EXCLUDED.valid_to,
        modified = now();
    `)
  },

  down: async () => {
    // Do nothing
  },
}
