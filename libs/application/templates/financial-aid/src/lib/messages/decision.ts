import { defineMessages } from 'react-intl'

export const decision = {
  approved: defineMessages({
    message: {
      id: 'fa.application:section.decision.approved.message',
      defaultMessage:
        'Umsókn þín um fjárhagsaðstoð í {month} hefur verið samþykkt. Ef þú hefur einhverjar athugasemdir hafðu samband með tölvupósti á netfangið {email}.',
      description:
        'Message to the applicant when Veita approves the application. The email is the municipality email.',
    },
    messageWithoutEmail: {
      id: 'fa.application:section.decision.approved.messageWithoutEmail',
      defaultMessage:
        'Umsókn þín um fjárhagsaðstoð í {month} hefur verið samþykkt.',
      description:
        'Same as the approved message, used when the municipality has no email',
    },
    spouseMessage: {
      id: 'fa.application:section.decision.approved.spouseMessage',
      defaultMessage:
        'Umsókn maka þíns um fjárhagsaðstoð hefur verið samþykkt. Maki þinn fær frekari upplýsingar um veitta aðstoð.',
      description: 'Message to the spouse when Veita approves the application',
    },
  }),
  rejected: defineMessages({
    message: {
      id: 'fa.application:section.decision.rejected.message',
      defaultMessage:
        'Umsókn þinni um fjárhagsaðstoð í {month} hefur verið synjað.',
      description:
        "Message to the applicant when Veita rejects the application. The counsellor's reason is shown below it.",
    },
    spouseMessage: {
      id: 'fa.application:section.decision.rejected.spouseMessage',
      defaultMessage:
        'Umsókn maka þíns um fjárhagsaðstoð hefur verið synjað. Maki þinn fær frekari upplýsingar frá sveitarfélaginu.',
      description: 'Message to the spouse when Veita rejects the application',
    },
    appealDescriptionWithoutEmail: {
      id: 'fa.application:section.decision.rejected.appealDescriptionWithoutEmail#markdown',
      defaultMessage:
        'Bent skal á að unnt er að skjóta ákvörðun þessari til áfrýjunarnefndar þíns sveitarfélags. Skal það gert skriflega og innan fjögurra vikna. \n\n Ákvörðun ráðsins má síðan skjóta til úrskurðarnefndar velferðarmála, Katrínartúni 2, 105 Reykjavík innan þriggja mánaða.',
      description:
        'The old appeal text without the email sentence, used when the municipality has no email',
    },
    rulesInfo: {
      id: 'fa.application:section.decision.rejected.rulesInfo',
      defaultMessage:
        'Frekari upplýsingar um fjárhagsaðstoð má finna í reglunum hér að neðan.',
      description: 'Text above the rules link on the rejected screen',
    },
    rulesLink: {
      id: 'fa.application:section.decision.rejected.rulesLink#markdown',
      defaultMessage: '[Sjá reglur um fjárhagsaðstoð]({rulesPage})',
      description: 'Link to the municipality rules on the rejected screen',
    },
  }),
}
