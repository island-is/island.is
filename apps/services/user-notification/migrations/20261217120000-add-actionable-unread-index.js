'use strict'

// Partial index for the unread Actionable notifications list
// (GET /v1/me/notifications?filter=ACTIONABLE_UNREAD), which runs
// WHERE recipient = ? AND read = false AND priority_type = 'Actionable'
// ORDER BY id DESC.
//
// CONCURRENTLY avoids blocking writes to user_notification while the index
// builds. It cannot run inside a transaction, and sequelize-cli does not wrap
// migrations in one. If the build fails it leaves an INVALID index behind,
// which IF NOT EXISTS would then skip, so run down and then up again.
module.exports = {
  /** Creates the partial (recipient, id) index for unread Actionable rows. */
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      CREATE INDEX CONCURRENTLY IF NOT EXISTS "user_notification_recipient_id_actionable_unread_idx"
      ON "user_notification" ("recipient", "id")
      WHERE "read" = false AND "priority_type" = 'Actionable';
    `)
  },

  /** Drops the partial index. */
  async down(queryInterface) {
    await queryInterface.sequelize.query(
      'DROP INDEX CONCURRENTLY IF EXISTS "user_notification_recipient_id_actionable_unread_idx";',
    )
  },
}
