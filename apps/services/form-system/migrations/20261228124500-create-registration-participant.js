'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    return queryInterface.sequelize.transaction(async (t) => {
      await queryInterface.createTable(
        'registration_participant',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: Sequelize.UUIDV4,
          },
          created: {
            type: 'TIMESTAMP WITH TIME ZONE',
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            allowNull: false,
          },
          modified: {
            type: 'TIMESTAMP WITH TIME ZONE',
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            allowNull: false,
          },
          national_id: {
            type: Sequelize.STRING,
            allowNull: true,
          },
          name: {
            type: Sequelize.STRING,
            allowNull: false,
            defaultValue: '',
          },
          contact_info: {
            type: Sequelize.JSONB,
            allowNull: true,
          },
          status: {
            type: Sequelize.STRING,
            allowNull: false,
            defaultValue: 'RESERVED',
          },
          reserved_at: {
            type: 'TIMESTAMP WITH TIME ZONE',
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            allowNull: false,
          },
          position: {
            type: Sequelize.INTEGER,
            allowNull: true,
          },
          instance_id: {
            type: Sequelize.STRING,
            allowNull: false,
          },
          application_id: {
            type: Sequelize.UUID,
            onDelete: 'CASCADE',
            allowNull: false,
            references: {
              model: 'application',
              key: 'id',
            },
          },
        },
        { transaction: t },
      )

      await queryInterface.addIndex(
        'registration_participant',
        ['instance_id'],
        { transaction: t },
      )

      await queryInterface.addIndex(
        'registration_participant',
        ['application_id'],
        { transaction: t },
      )

      await queryInterface.addIndex(
        'registration_participant',
        ['instance_id', 'national_id'],
        {
          name: 'registration_participant_instance_national_id_active_unique',
          unique: true,
          where: { status: { [Sequelize.Op.ne]: 'CANCELLED' } },
          transaction: t,
        },
      )
    })
  },

  async down(queryInterface) {
    return queryInterface.sequelize.transaction((t) =>
      queryInterface.dropTable('registration_participant', { transaction: t }),
    )
  },
}
