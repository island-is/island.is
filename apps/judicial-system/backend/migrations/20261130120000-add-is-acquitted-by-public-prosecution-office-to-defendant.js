'use strict'

module.exports = {
  up: (queryInterface, Sequelize) => {
    return queryInterface.sequelize.transaction(async (t) => {
      await queryInterface.addColumn(
        'defendant',
        'is_acquitted_by_public_prosecution_office',
        {
          type: Sequelize.BOOLEAN,
          allowNull: true,
        },
        { transaction: t },
      )

      await queryInterface.sequelize.query(
        `
        UPDATE "defendant" d
        SET "is_acquitted_by_public_prosecution_office" = v."is_acquitted_by_public_prosecution_office"
        FROM (
          SELECT DISTINCT ON ("defendant_id")
            "defendant_id",
            "is_acquitted_by_public_prosecution_office"
          FROM "verdict"
          ORDER BY "defendant_id", "created" DESC
        ) v
        WHERE d."id" = v."defendant_id"
          AND v."is_acquitted_by_public_prosecution_office" IS NOT NULL
        `,
        { transaction: t },
      )
    })
  },

  down: (queryInterface) => {
    return queryInterface.sequelize.transaction((t) =>
      queryInterface.removeColumn(
        'defendant',
        'is_acquitted_by_public_prosecution_office',
        { transaction: t },
      ),
    )
  },
}
