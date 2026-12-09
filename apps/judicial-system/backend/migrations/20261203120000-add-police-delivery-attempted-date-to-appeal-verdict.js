'use strict'

module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.addColumn(
      'appeal_verdict',
      'police_delivery_attempted_date',
      { type: Sequelize.DATE, allowNull: true },
    ),

  down: (queryInterface) =>
    queryInterface.removeColumn(
      'appeal_verdict',
      'police_delivery_attempted_date',
    ),
}
