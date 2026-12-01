'use strict'

module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction((t) =>
      queryInterface.addColumn(
        'appeal_verdict',
        'service_information_for_defendant',
        {
          type: Sequelize.ARRAY(Sequelize.STRING),
          allowNull: true,
        },
        { transaction: t },
      ),
    ),
  down: (queryInterface) =>
    queryInterface.sequelize.transaction((t) =>
      queryInterface.removeColumn(
        'appeal_verdict',
        'service_information_for_defendant',
        { transaction: t },
      ),
    ),
}
