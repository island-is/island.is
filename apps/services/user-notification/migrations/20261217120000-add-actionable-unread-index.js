'use strict'

const INDEX_NAME = 'user_notification_recipient_id_actionable_unread_idx'

/** Returns whether the index exists and, if so, whether Postgres can use it. */
const getIndexState = async (queryInterface) => {
  const [rows] = await queryInterface.sequelize.query(
    `SELECT i.indisvalid AS "isValid"
     FROM pg_index i
     JOIN pg_class c ON c.oid = i.indexrelid
     WHERE c.relname = :name AND pg_catalog.pg_table_is_visible(c.oid);`,
    { replacements: { name: INDEX_NAME } },
  )
  return rows.length === 0
    ? { exists: false, isValid: false }
    : { exists: true, isValid: rows[0].isValid }
}

// Partial index for the unread Actionable notifications list
// (GET /v1/me/notifications?filter=ACTIONABLE_UNREAD), which runs
// WHERE recipient = ? AND read = false AND priority_type = 'Actionable'
// ORDER BY id DESC.
//
// CONCURRENTLY avoids blocking writes to user_notification while the index
// builds. It cannot run inside a transaction, and sequelize-cli does not wrap
// migrations in one. A failed concurrent build leaves an INVALID index behind
// and the migration is not recorded, so up() drops such a leftover before
// building, and fails if the result is not valid. Rerunning db:migrate is
// enough to retry. Do not use db:migrate:undo for that, as it reverts the
// last recorded migration, not this one.
module.exports = {
  /** Creates the partial (recipient, id) index for unread Actionable rows. */
  async up(queryInterface) {
    const before = await getIndexState(queryInterface)
    if (before.exists && !before.isValid) {
      await queryInterface.sequelize.query(
        `DROP INDEX CONCURRENTLY IF EXISTS "${INDEX_NAME}";`,
      )
    }

    await queryInterface.sequelize.query(`
      CREATE INDEX CONCURRENTLY IF NOT EXISTS "${INDEX_NAME}"
      ON "user_notification" ("recipient", "id")
      WHERE "read" = false AND "priority_type" = 'Actionable';
    `)

    const after = await getIndexState(queryInterface)
    if (!after.isValid) {
      throw new Error(`Index ${INDEX_NAME} was not created as a valid index`)
    }
  },

  /** Drops the partial index. */
  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `DROP INDEX CONCURRENTLY IF EXISTS "${INDEX_NAME}";`,
    )
  },
}
