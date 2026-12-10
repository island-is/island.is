'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('value', 'display_metadata', {
      type: Sequelize.JSONB,
      allowNull: true,
    })
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('value', 'display_metadata')
  },
}
