'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'scheduled_notification',
        'deadline_key',
        { type: Sequelize.STRING, allowNull: true },
        { transaction },
      )
      await queryInterface.addIndex(
        'scheduled_notification',
        ['application_id', 'deadline_key'],
        {
          name: 'scheduled_notification_deadline_key_idx',
          unique: true,
          transaction,
        },
      )
    })
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex(
        'scheduled_notification',
        'scheduled_notification_deadline_key_idx',
        { transaction },
      )
      await queryInterface.removeColumn(
        'scheduled_notification',
        'deadline_key',
        { transaction },
      )
    })
  },
}
