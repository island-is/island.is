'use strict'

// A notification to Gervimaður Noregur (principal) that was also sent to
// Gervimaður Færeyjar (delegate) on their behalf, as the worker does for
// delegations. Gives the delegate's actor profile a sender category.
// The delegation itself comes from the auth-api-lib seeders.
const principal = '0101302129'
const delegate = '0101302399'
const senderId = '5402697509' // Fjársýslan
const templateId = 'HNIPP.DEMO.RECEIPT.INFORMATIVE'
const category = 'kvittanir'

const messageId = '3b0d6a52-7c1e-4f0a-9d3e-2a6f1c8e4b71'
const actorMessageId = '8e2f4c19-5a7b-4d3c-b1e6-9f0a2d7c5e83'

module.exports = {
  up: async (queryInterface) => {
    const now = new Date()

    const [[{ id: userNotificationId }]] = await queryInterface.sequelize.query(
      `INSERT INTO user_notification
         (message_id, recipient, sender_id, template_id, args, created, updated, read, seen)
       VALUES (:messageId, :principal, :senderId, :templateId, :args, :now, :now, false, false)
       RETURNING id`,
      {
        replacements: {
          messageId,
          principal,
          senderId,
          templateId,
          args: JSON.stringify([{ key: 'sender', value: 'Fjársýslan' }]),
          now,
        },
      },
    )

    await queryInterface.bulkInsert('actor_notification', [
      {
        user_notification_id: userNotificationId,
        message_id: actorMessageId,
        recipient: delegate,
        was_sent: true,
        created: now,
      },
    ])

    await queryInterface.bulkInsert(
      'user_notification_sender',
      [
        {
          recipient: principal,
          sender_id: senderId,
          template_id: templateId,
          category,
          priority_type: 'Informative',
          source_type: 'General',
        },
      ],
      { ignoreDuplicates: true },
    )
  },

  down: async (queryInterface) => {
    await queryInterface.bulkDelete('actor_notification', {
      message_id: actorMessageId,
    })
    await queryInterface.bulkDelete('user_notification', {
      message_id: messageId,
    })
    await queryInterface.bulkDelete('user_notification_sender', {
      recipient: principal,
      sender_id: senderId,
      template_id: templateId,
    })
  },
}
