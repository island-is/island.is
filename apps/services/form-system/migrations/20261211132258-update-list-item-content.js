'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    return queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.renameColumn('list_item', 'description', 'tooltip', {
        transaction,
      })
      await queryInterface.addColumn(
        'list_item',
        'sub_label',
        {
          type: Sequelize.JSON,
          allowNull: true,
          defaultValue: { is: '', en: '' },
        },
        { transaction },
      )
      await queryInterface.addColumn(
        'list_item',
        'is_required',
        {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: false,
        },
        { transaction },
      )
    })
  },

  async down(queryInterface) {
    return queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeColumn('list_item', 'is_required', {
        transaction,
      })
      await queryInterface.removeColumn('list_item', 'sub_label', {
        transaction,
      })
      await queryInterface.renameColumn('list_item', 'tooltip', 'description', {
        transaction,
      })
    })
  },
}
