'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('screen', 'input_field_ids', {
      type: Sequelize.JSONB,
      allowNull: false,
      defaultValue: [],
    })
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('screen', 'input_field_ids')
  },
}
