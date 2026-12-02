'use strict'

module.exports = {
  up: (queryInterface, Sequelize) => {
    return queryInterface.sequelize.transaction((t) =>
      queryInterface.addColumn(
        'appeal_verdict',
        'service_decision_confirmed_date',
        { type: Sequelize.DATE, allowNull: true },
        { transaction: t },
      ),
    )
  },

  down: (queryInterface) => {
    return queryInterface.sequelize.transaction((t) =>
      queryInterface.removeColumn(
        'appeal_verdict',
        'service_decision_confirmed_date',
        { transaction: t },
      ),
    )
  },
}
