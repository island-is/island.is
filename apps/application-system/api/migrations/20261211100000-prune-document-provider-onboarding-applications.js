'use strict'

// The DocumentProviderOnboarding application is being removed. Making every
// application of that type due for pruning lets the application lifecycle
// worker prune them (delete attachments, clear answers and external data and
// set `pruned`), the same way it prunes any application when its `prune_at`
// has passed. `pruned` is left to the worker.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.query(`
      UPDATE application
      SET prune_at = now()
      WHERE type_id = 'DocumentProviderOnboarding'
        AND pruned = false
        AND user_deleted = false
    `)
  },

  down: async () => {
    // Pruning cannot be undone, so there is nothing to roll back
    return
  },
}
