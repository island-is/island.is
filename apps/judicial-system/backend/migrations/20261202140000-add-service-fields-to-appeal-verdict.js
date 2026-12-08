'use strict'

module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction((t) =>
      Promise.all([
        queryInterface.addColumn(
          'appeal_verdict',
          'service_information_for_defendant',
          {
            type: Sequelize.ARRAY(Sequelize.STRING),
            allowNull: true,
          },
          { transaction: t },
        ),
        queryInterface.addColumn(
          'appeal_verdict',
          'service_decision_confirmed_date',
          { type: Sequelize.DATE, allowNull: true },
          { transaction: t },
        ),
      ]),
    ),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction((t) =>
      Promise.all([
        queryInterface.removeColumn(
          'appeal_verdict',
          'service_decision_confirmed_date',
          { transaction: t },
        ),
        queryInterface.removeColumn(
          'appeal_verdict',
          'service_information_for_defendant',
          { transaction: t },
        ),
      ]),
    ),
}
