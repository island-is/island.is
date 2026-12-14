'use strict'

module.exports = {
  async up(queryInterface) {
    await queryInterface.removeColumn('form', 'use_validate')
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.addColumn('form', 'use_validate', {
      type: Sequelize.BOOLEAN,
      defaultValue: false,
    })
  },
}
