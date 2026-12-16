import { defineMessages } from 'react-intl'

// Veita only: texts for the approved and rejected states. Titles, the appeal
// text and the links reuse the old flow's status messages.
// TODO: Have the texts reviewed (and added to Contentful) before release.
export const decision = {
  approved: defineMessages({
    message: {
      id: 'fa.application:section.decision.approved.message',
      defaultMessage:
        'Umsókn þín um fjárhagsaðstoð hefur verið samþykkt. Sveitarfélagið sendir þér nánari upplýsingar um veitta aðstoð og útgreiðslu.',
      description:
        'Message to the applicant when Veita approves the application',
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
        'Umsókn þinni um fjárhagsaðstoð hefur verið synjað. Sveitarfélagið sendir þér nánari skýringu á ákvörðuninni.',
      description:
        'Message to the applicant when Veita rejects the application',
    },
    spouseMessage: {
      id: 'fa.application:section.decision.rejected.spouseMessage',
      defaultMessage:
        'Umsókn maka þíns um fjárhagsaðstoð hefur verið synjað. Maki þinn fær frekari upplýsingar frá sveitarfélaginu.',
      description: 'Message to the spouse when Veita rejects the application',
    },
    rulesLink: {
      id: 'fa.application:section.decision.rejected.rulesLink#markdown',
      defaultMessage: '[Sjá reglur um fjárhagsaðstoð]({rulesPage})',
      description: 'Link to the municipality rules on the rejected screen',
    },
  }),
}
