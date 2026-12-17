'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('application', 'transition_started_at', {
      type: Sequelize.DATE,
      allowNull: true,
      defaultValue: null,
    })
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('application', 'transition_started_at')
  },
}
