'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    return queryInterface.sequelize.transaction((t) =>
      queryInterface.createTable(
        'registration_slot',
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
          instance_id: {
            type: Sequelize.STRING,
            allowNull: false,
            defaultValue: '',
          },
          start_date: {
            type: 'TIMESTAMP WITH TIME ZONE',
            allowNull: true,
          },
          end_date: {
            type: 'TIMESTAMP WITH TIME ZONE',
            allowNull: true,
          },
          location: {
            type: Sequelize.STRING,
            allowNull: false,
            defaultValue: '',
          },
          max_participants: {
            type: Sequelize.INTEGER,
            allowNull: true,
          },
          max_participants_per_registration: {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 1,
          },
          allow_waiting_list: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
          },
          field_id: {
            type: Sequelize.UUID,
            onDelete: 'CASCADE',
            allowNull: false,
            references: {
              model: 'field',
              key: 'id',
            },
          },
        },
        { transaction: t },
      ),
    )
  },

  async down(queryInterface) {
    return queryInterface.sequelize.transaction((t) =>
      queryInterface.dropTable('registration_slot', { transaction: t }),
    )
  },
}
