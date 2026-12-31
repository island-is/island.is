'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'delegation_request',
        'kind',
        {
          type: Sequelize.ENUM('new', 'extension'),
          allowNull: false,
          defaultValue: 'new',
        },
        { transaction },
      )
      // An extension asks for neither: the giver already knows the holder.
      await queryInterface.changeColumn(
        'delegation_request',
        'relationship',
        { type: Sequelize.STRING(1024), allowNull: true },
        { transaction },
      )
      await queryInterface.changeColumn(
        'delegation_request',
        'reason',
        { type: Sequelize.TEXT, allowNull: true },
        { transaction },
      )
      await queryInterface.addColumn(
        'delegation_request_scope',
        'previous_valid_to',
        { type: Sequelize.DATE, allowNull: true },
        { transaction },
      )
    })
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeColumn(
        'delegation_request_scope',
        'previous_valid_to',
        { transaction },
      )
      await queryInterface.sequelize.query(
        `UPDATE delegation_request SET relationship = '' WHERE relationship IS NULL;
         UPDATE delegation_request SET reason = '' WHERE reason IS NULL;`,
        { transaction },
      )
      await queryInterface.changeColumn(
        'delegation_request',
        'reason',
        { type: Sequelize.TEXT, allowNull: false },
        { transaction },
      )
      await queryInterface.changeColumn(
        'delegation_request',
        'relationship',
        { type: Sequelize.STRING(1024), allowNull: false },
        { transaction },
      )
      await queryInterface.removeColumn('delegation_request', 'kind', {
        transaction,
      })
      await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_delegation_request_kind";',
        { transaction },
      )
    })
  },
}
