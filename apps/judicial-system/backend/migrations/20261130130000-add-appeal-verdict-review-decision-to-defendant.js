'use strict'

module.exports = {
  up: (queryInterface, Sequelize) => {
    return queryInterface.sequelize.transaction((t) =>
      queryInterface.addColumn(
        'defendant',
        'appeal_verdict_review_decision',
        { type: Sequelize.STRING, allowNull: true },
        { transaction: t },
      ),
    )
  },

  down: (queryInterface) => {
    return queryInterface.sequelize.transaction((t) =>
      queryInterface.removeColumn(
        'defendant',
        'appeal_verdict_review_decision',
        { transaction: t },
      ),
    )
  },
}
