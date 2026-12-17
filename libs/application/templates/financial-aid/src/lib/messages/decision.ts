import { defineMessages } from 'react-intl'

// Veita only: texts for the approved and rejected states. Titles, the appeal
// text and the links reuse the old flow's status messages. The rejection
// reason itself comes from Veita (answers.rejection).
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
